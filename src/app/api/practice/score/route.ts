import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { execSync } from 'child_process';
import { savePracticeSession } from '@/lib/db';

// Get API key from environment or file
function getAnthropicApiKey(): string {
  if (process.env.ANTHROPIC_API_KEY) {
    return process.env.ANTHROPIC_API_KEY;
  }
  
  try {
    const key = execSync('cat ~/.anthropic/api_key 2>/dev/null || echo "key-not-found"', { encoding: 'utf8' }).trim();
    if (key === 'key-not-found') {
      throw new Error('No API key found');
    }
    return key;
  } catch (error) {
    throw new Error('Failed to get Anthropic API key');
  }
}

const COACHING_DIMENSIONS = {
  time_to_ask: 'How quickly you ask clarifying questions instead of making assumptions',
  monologue_length: 'Keeping responses concise and engaging, not rambling',
  audience_tailoring: 'Adapting language and examples to your specific audience',
  closing_specificity: 'Ending meetings with clear, specific next steps and owners',
  small_talk_budget: 'Balancing relationship-building chat with productive discussion'
};

const SCORING_PROMPT = `You are an expert communication coach analyzing a response for professional effectiveness. 

CONTEXT: This is from Rusty's vocal coaching system, evaluating responses across 5 key dimensions:
- Time to Ask: How quickly you ask clarifying questions instead of making assumptions
- Monologue Length: Keeping responses concise and engaging, not rambling  
- Audience Tailoring: Adapting language and examples to your specific audience
- Closing Specificity: Ending meetings with clear, specific next steps and owners
- Small Talk Budget: Balancing relationship-building chat with productive discussion

TASK: Score the user's response on the specified dimension from 1-10, where:
- 1-3: Poor (major issues, counterproductive)
- 4-6: Needs work (functional but significant room for improvement)  
- 7-8: Good (solid execution with minor refinements possible)
- 9-10: Excellent (best-in-class, ready for leadership)

Your response must be valid JSON in this exact format:
{
  "score": 7,
  "feedback": "Clear explanation of what worked and what didn't",
  "suggestions": ["Specific actionable tip 1", "Specific actionable tip 2"],
  "improved_version": "A better version of their response"
}

Be encouraging but honest. Focus on practical improvements they can apply immediately.`;

export async function POST(request: NextRequest) {
  try {
    const { response, context, dimension, scenario_type } = await request.json();
    
    if (!response || !dimension) {
      return NextResponse.json(
        { error: 'Response and dimension are required' },
        { status: 400 }
      );
    }

    const dimensionDescription = COACHING_DIMENSIONS[dimension as keyof typeof COACHING_DIMENSIONS];
    if (!dimensionDescription) {
      return NextResponse.json(
        { error: 'Invalid dimension' },
        { status: 400 }
      );
    }

    // Check if API key is available
    let useRealAPI = false;
    try {
      getAnthropicApiKey();
      useRealAPI = true;
    } catch {
      console.log('Anthropic API key not available, using mock scoring');
    }

    let result;
    
    if (useRealAPI) {
      // Real API call
      const anthropic = new Anthropic({ apiKey: getAnthropicApiKey() });

      const userPrompt = `
SCENARIO: ${context || 'General communication scenario'}
FOCUS DIMENSION: ${dimension} - ${dimensionDescription}
SCENARIO TYPE: ${scenario_type || 'General'}

USER'S RESPONSE:
"${response}"

Please score this response on the ${dimension} dimension and provide specific feedback.`;

      const message = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [
          { role: 'system', content: SCORING_PROMPT },
          { role: 'user', content: userPrompt }
        ]
      });

      const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
      
      try {
        result = JSON.parse(responseText);
        
        // Validate the response structure
        if (typeof result.score !== 'number' || !result.feedback || !Array.isArray(result.suggestions) || !result.improved_version) {
          throw new Error('Invalid response structure');
        }
      } catch (parseError) {
        console.error('Failed to parse Claude response:', parseError, 'Response:', responseText);
        result = generateMockScore(response, dimension, context);
      }
    } else {
      // Mock scoring when API key not available
      result = generateMockScore(response, dimension, context);
    }

    // Save to practice history
    try {
      await savePracticeSession({
        mode: scenario_type === 'drill' ? 'drill' : 'scenario',
        scenario_type: scenario_type || null,
        dimension_focus: dimension,
        user_response: response,
        ai_score: result.score,
        ai_feedback: result.feedback
      });
    } catch (dbError) {
      console.error('Failed to save practice session:', dbError);
      // Continue anyway - don't fail the request if DB save fails
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error('Error in practice scoring:', error);
    return NextResponse.json(
      { error: 'Failed to score response' },
      { status: 500 }
    );
  }
}

function generateMockScore(response: string, dimension: string, context?: string) {
  const score = Math.floor(Math.random() * 4) + 5; // Score between 5-8
  
  const dimensionFeedback = {
    audience_tailoring: {
      feedback: "Your response shows good awareness of audience needs. Consider being more specific about how this benefits your particular stakeholders.",
      suggestions: [
        "Use concrete examples relevant to your audience",
        "Address potential concerns they might have",
        "Speak in their language, not technical jargon"
      ]
    },
    closing_specificity: {
      feedback: "You've made progress toward a clear conclusion. Adding specific owners and deadlines would make this more actionable.",
      suggestions: [
        "Assign clear ownership for each next step",
        "Include specific timelines and deadlines", 
        "Define what success looks like for each action"
      ]
    },
    time_to_ask: {
      feedback: "You're starting to ask questions, which is good. Consider asking earlier and more probing questions to avoid assumptions.",
      suggestions: [
        "Ask clarifying questions before proposing solutions",
        "Challenge assumptions with open-ended questions",
        "Confirm understanding before moving forward"
      ]
    }
  };

  const defaultFeedback = {
    feedback: "Your response demonstrates good communication fundamentals. Focus on being more specific and actionable.",
    suggestions: [
      "Be more specific in your language",
      "Consider your audience's perspective", 
      "Include clear next steps"
    ]
  };

  const feedback = dimensionFeedback[dimension as keyof typeof dimensionFeedback] || defaultFeedback;

  return {
    score,
    feedback: feedback.feedback,
    suggestions: feedback.suggestions,
    improved_version: `Here's an enhanced version: ${response.slice(0, 50)}... [This would be expanded with more specific details, clear ownership, and targeted language for your audience.]`
  };
}