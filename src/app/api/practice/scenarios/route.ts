import { NextResponse } from 'next/server';
import { getMeetings } from '@/lib/db';

interface PracticeScenario {
  id: string;
  type: 'audience_tailoring' | 'closing_specificity';
  title: string;
  context: string;
  prompt: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export async function GET() {
  try {
    // Get real meeting data to make scenarios realistic
    const meetings = await getMeetings();
    
    // Extract participant names and meeting types
    const participants = new Set<string>();
    const meetingTypes = new Set<string>();
    
    meetings.forEach(meeting => {
      if (meeting.participants) {
        meeting.participants.split(',').forEach(p => participants.add(p.trim()));
      }
      if (meeting.meeting_type) {
        meetingTypes.add(meeting.meeting_type);
      }
    });

    const participantArray = Array.from(participants).slice(0, 10); // Limit to 10 names
    const meetingTypeArray = Array.from(meetingTypes);

    // Generate scenarios based on real data
    const scenarios: PracticeScenario[] = [
      // Audience Tailoring scenarios
      {
        id: 'at-1',
        type: 'audience_tailoring',
        title: 'Technical to Executive',
        context: `You're presenting the WAVE platform status to a VP who isn't technical`,
        prompt: 'Explain the current WAVE platform progress and upcoming milestones in language that resonates with business leadership.',
        difficulty: 'medium'
      },
      {
        id: 'at-2', 
        type: 'audience_tailoring',
        title: 'Cross-Team Update',
        context: `You need to update ${participantArray[0] || 'Keith'} from a different department about your innovation pod work`,
        prompt: 'Give a 2-minute update on your innovation pod progress, tailoring your language for someone outside your immediate team.',
        difficulty: 'easy'
      },
      {
        id: 'at-3',
        type: 'audience_tailoring', 
        title: 'Stakeholder Brief',
        context: `You're briefing ${participantArray[1] || 'Dmitri'} who has limited context on your project`,
        prompt: 'Explain why your current project matters and what support you need, assuming they know very little background.',
        difficulty: 'hard'
      },

      // Closing Specificity scenarios  
      {
        id: 'cs-1',
        type: 'closing_specificity',
        title: 'Project Next Steps',
        context: `End of a ${meetingTypeArray[0] || 'planning'} meeting about the innovation pod`,
        prompt: 'Close this meeting with specific next steps, owners, and timelines.',
        difficulty: 'easy'
      },
      {
        id: 'cs-2',
        type: 'closing_specificity', 
        title: 'Decision Required',
        context: `You need a decision from ${participantArray[2] || 'the team'} on platform architecture`,
        prompt: 'End this discussion by clearly defining what decision is needed, by when, and who will make it.',
        difficulty: 'medium'
      },
      {
        id: 'cs-3',
        type: 'closing_specificity',
        title: 'Complex Multi-Team Close',
        context: 'Wrapping up a cross-functional meeting with multiple workstreams and dependencies',
        prompt: 'Close this meeting with clear next steps that account for dependencies between teams and different timelines.',
        difficulty: 'hard'
      },

      // Quick drill scenarios
      {
        id: 'qd-1',
        type: 'audience_tailoring',
        title: '60-Second Pitch',
        context: `You have 60 seconds to pitch the hackathon idea to ${participantArray[3] || 'leadership'}`,
        prompt: 'Pitch your hackathon proposal in under 60 seconds. Timer starts now!',
        difficulty: 'medium'
      },
      {
        id: 'qd-2',
        type: 'closing_specificity',
        title: 'Meeting Rescue',
        context: 'A meeting is running over time and losing focus',
        prompt: 'Bring this meeting to a productive close with clear outcomes and next steps.',
        difficulty: 'hard'
      }
    ];

    // Add more scenarios dynamically based on available data
    if (participantArray.length > 0) {
      scenarios.push({
        id: 'at-dynamic',
        type: 'audience_tailoring',
        title: 'Real Participant Brief', 
        context: `You need to brief ${participantArray[Math.floor(Math.random() * participantArray.length)]} on your current priorities`,
        prompt: 'Give a concise but complete update on your current work, tailored for this specific person.',
        difficulty: 'medium'
      });
    }

    return NextResponse.json({ scenarios });
  } catch (error) {
    console.error('Error generating scenarios:', error);
    
    // Return fallback scenarios if database fails
    const fallbackScenarios: PracticeScenario[] = [
      {
        id: 'fallback-1',
        type: 'audience_tailoring',
        title: 'Technical Explanation',
        context: 'Explaining a technical concept to a non-technical stakeholder',
        prompt: 'Explain your current project progress without using technical jargon.',
        difficulty: 'medium'
      },
      {
        id: 'fallback-2', 
        type: 'closing_specificity',
        title: 'Meeting Wrap-up',
        context: 'End of a team planning meeting',
        prompt: 'Close this meeting with specific next steps and clear ownership.',
        difficulty: 'easy'
      }
    ];

    return NextResponse.json({ scenarios: fallbackScenarios });
  }
}