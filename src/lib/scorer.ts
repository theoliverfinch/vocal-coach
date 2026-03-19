import { ParsedTranscript, SpeakerSegment } from './parser';
import { MeetingMetrics } from './metrics';

export interface DimensionScore {
  dimension: string;
  score: number; // 1-10
  evidence: string;
  details?: any;
}

export interface ScoringResult {
  timeToAsk: DimensionScore;
  monologueLength: DimensionScore;
  audienceTailoring: DimensionScore;
  closingSpecificity: DimensionScore;
  smallTalkBudget: DimensionScore;
}

export class ScoringEngine {
  scoreTranscript(transcript: ParsedTranscript, metrics: MeetingMetrics): ScoringResult {
    return {
      timeToAsk: this.scoreTimeToAsk(transcript),
      monologueLength: this.scoreMonologueLength(metrics),
      audienceTailoring: this.scoreAudienceTailoring(transcript),
      closingSpecificity: this.scoreClosingSpecificity(transcript),
      smallTalkBudget: this.scoreSmallTalkBudget(transcript)
    };
  }

  private scoreTimeToAsk(transcript: ParsedTranscript): DimensionScore {
    const { rustySegments } = transcript;
    
    if (rustySegments.length === 0) {
      return {
        dimension: 'time_to_ask',
        score: 1,
        evidence: 'No speaking turns found for Rusty'
      };
    }

    // Look for questions or requests in Rusty's segments
    let firstQuestionPosition = -1;
    let questionSegment = '';
    
    for (let i = 0; i < rustySegments.length; i++) {
      const segment = rustySegments[i];
      
      if (this.containsQuestionOrRequest(segment.text)) {
        firstQuestionPosition = i;
        questionSegment = segment.text.substring(0, 100) + '...';
        break;
      }
    }
    
    if (firstQuestionPosition === -1) {
      return {
        dimension: 'time_to_ask',
        score: 3,
        evidence: 'No clear questions or requests found in transcript'
      };
    }
    
    const totalTurns = rustySegments.length;
    const positionRatio = firstQuestionPosition / totalTurns;
    
    // Score based on how early the first question appears
    let score: number;
    if (positionRatio <= 0.1) score = 10; // First 10%
    else if (positionRatio <= 0.2) score = 8;  // First 20%
    else if (positionRatio <= 0.3) score = 6;  // First 30%
    else if (positionRatio <= 0.5) score = 4;  // First 50%
    else score = 2; // After 50%
    
    return {
      dimension: 'time_to_ask',
      score,
      evidence: `First question/request at position ${firstQuestionPosition + 1}/${totalTurns} (${Math.round(positionRatio * 100)}%): "${questionSegment}"`
    };
  }

  private scoreMonologueLength(metrics: MeetingMetrics): DimensionScore {
    const { averageWordsPerTurn, longestMonologue } = metrics;
    
    // Target: ~150 words per turn (about 60 seconds of speech)
    const targetWords = 150;
    const excessiveWords = 250;
    
    let avgScore: number;
    if (averageWordsPerTurn <= targetWords) {
      avgScore = 10 - (averageWordsPerTurn / targetWords) * 2; // Scale from 10 to 8
    } else if (averageWordsPerTurn <= excessiveWords) {
      avgScore = 8 - ((averageWordsPerTurn - targetWords) / (excessiveWords - targetWords)) * 6; // Scale from 8 to 2
    } else {
      avgScore = 1;
    }
    
    // Penalize very long individual monologues
    let maxScore = 10;
    if (longestMonologue > 400) maxScore = 2;
    else if (longestMonologue > 300) maxScore = 4;
    else if (longestMonologue > 200) maxScore = 6;
    
    const finalScore = Math.max(1, Math.min(avgScore, maxScore));
    
    return {
      dimension: 'monologue_length',
      score: Math.round(finalScore),
      evidence: `Average: ${Math.round(averageWordsPerTurn)} words/turn, Longest: ${longestMonologue} words`,
      details: { averageWordsPerTurn, longestMonologue, targetWords }
    };
  }

  private scoreAudienceTailoring(transcript: ParsedTranscript): DimensionScore {
    const { rustySegments } = transcript;
    
    if (rustySegments.length === 0) {
      return {
        dimension: 'audience_tailoring',
        score: 1,
        evidence: 'No speaking turns found for Rusty'
      };
    }

    let youReferences = 0;
    let listenerReferences = 0;
    let totalWords = 0;
    let examples: string[] = [];
    
    for (const segment of rustySegments) {
      const text = segment.text.toLowerCase();
      totalWords += segment.wordCount;
      
      // Count "you/your" references
      const youMatches = text.match(/\b(you|your|you're|you'll|you've|you'd)\b/g) || [];
      youReferences += youMatches.length;
      
      // Look for listener perspective language
      if (this.containsListenerPerspective(text)) {
        listenerReferences++;
        if (examples.length < 2) {
          examples.push(segment.text.substring(0, 80) + '...');
        }
      }
    }
    
    const youRatio = totalWords > 0 ? youReferences / totalWords : 0;
    const listenerRatio = rustySegments.length > 0 ? listenerReferences / rustySegments.length : 0;
    
    // Score based on audience-focused language
    let score = 1;
    
    if (youRatio >= 0.02) score += 3; // High "you" usage
    else if (youRatio >= 0.01) score += 2;
    else if (youRatio >= 0.005) score += 1;
    
    if (listenerRatio >= 0.3) score += 4; // Frequently considers listener perspective
    else if (listenerRatio >= 0.2) score += 3;
    else if (listenerRatio >= 0.1) score += 2;
    else if (listenerRatio > 0) score += 1;
    
    score = Math.min(10, score);
    
    const evidenceParts = [
      `"You" usage: ${youReferences}/${totalWords} words (${(youRatio * 100).toFixed(2)}%)`,
      `Listener perspective: ${listenerReferences}/${rustySegments.length} segments (${(listenerRatio * 100).toFixed(1)}%)`
    ];
    
    if (examples.length > 0) {
      evidenceParts.push(`Examples: ${examples.join(' | ')}`);
    }
    
    return {
      dimension: 'audience_tailoring',
      score,
      evidence: evidenceParts.join('. ')
    };
  }

  private scoreClosingSpecificity(transcript: ParsedTranscript): DimensionScore {
    const { rustySegments } = transcript;
    
    if (rustySegments.length === 0) {
      return {
        dimension: 'closing_specificity',
        score: 1,
        evidence: 'No speaking turns found for Rusty'
      };
    }

    // Look at the last 20% of Rusty's segments for closing statements
    const closingSegmentCount = Math.max(1, Math.ceil(rustySegments.length * 0.2));
    const closingSegments = rustySegments.slice(-closingSegmentCount);
    
    let specificityScore = 0;
    const evidence: string[] = [];
    
    for (const segment of closingSegments) {
      const text = segment.text;
      
      // Look for specific elements
      if (this.containsSpecificNames(text)) {
        specificityScore += 2;
        evidence.push('Specific names mentioned');
      }
      
      if (this.containsDateDeadlines(text)) {
        specificityScore += 3;
        evidence.push('Dates/deadlines mentioned');
      }
      
      if (this.containsClearDeliverables(text)) {
        specificityScore += 2;
        evidence.push('Clear deliverables specified');
      }
      
      if (this.containsActionLanguage(text)) {
        specificityScore += 1;
        evidence.push('Action-oriented language');
      }
    }
    
    // Cap at 10, minimum 1
    const finalScore = Math.max(1, Math.min(10, Math.ceil(specificityScore)));
    
    const evidenceText = evidence.length > 0 
      ? `Closing specificity elements: ${evidence.join(', ')}`
      : 'No specific closing elements found';
    
    return {
      dimension: 'closing_specificity',
      score: finalScore,
      evidence: evidenceText
    };
  }

  private scoreSmallTalkBudget(transcript: ParsedTranscript): DimensionScore {
    const { rustySegments } = transcript;
    
    if (rustySegments.length === 0) {
      return {
        dimension: 'small_talk_budget',
        score: 1,
        evidence: 'No speaking turns found for Rusty'
      };
    }

    // Examine first 10% of segments or first 3 segments, whichever is larger
    const openingSegmentCount = Math.max(3, Math.ceil(rustySegments.length * 0.1));
    const openingSegments = rustySegments.slice(0, openingSegmentCount);
    
    let smallTalkWords = 0;
    const smallTalkSegments: string[] = [];
    
    for (const segment of openingSegments) {
      if (this.isSmallTalk(segment.text)) {
        smallTalkWords += segment.wordCount;
        smallTalkSegments.push(segment.text.substring(0, 50) + '...');
      }
    }
    
    // Target: ~90 seconds = ~225 words of small talk
    const targetWords = 225;
    const tolerance = 75; // ±75 words is acceptable
    
    let score: number;
    
    if (smallTalkWords === 0) {
      score = 3; // No warmth is bad
    } else if (Math.abs(smallTalkWords - targetWords) <= tolerance) {
      score = 10; // Perfect balance
    } else if (smallTalkWords < targetWords - tolerance) {
      // Too little small talk
      score = 5 + (smallTalkWords / (targetWords - tolerance)) * 3;
    } else {
      // Too much small talk
      const excess = smallTalkWords - (targetWords + tolerance);
      score = 8 - Math.min(6, excess / 50); // Decrease score for excess
    }
    
    score = Math.max(1, Math.round(score));
    
    const evidenceText = smallTalkWords > 0
      ? `Small talk: ${smallTalkWords} words (target: ${targetWords}±${tolerance}). Examples: ${smallTalkSegments.join(' | ')}`
      : `No small talk detected in opening (target: ${targetWords}±${tolerance} words)`;
    
    return {
      dimension: 'small_talk_budget',
      score,
      evidence: evidenceText
    };
  }

  // Helper methods for pattern detection

  private containsQuestionOrRequest(text: string): boolean {
    const questionPatterns = [
      /\?/,
      /\b(can you|could you|would you|will you|do you|are you|have you)\b/i,
      /\b(what|how|when|where|why|which|who)\b.*?\b(is|are|do|does|did|will|would|can|could)\b/i,
      /\b(I need|I want|I'm looking for|can we|should we|let's)\b/i
    ];
    
    return questionPatterns.some(pattern => pattern.test(text));
  }

  private containsListenerPerspective(text: string): boolean {
    const patterns = [
      /\b(from your perspective|in your view|what do you think|how do you see)\b/i,
      /\b(your priorities|your goals|your concerns|your needs)\b/i,
      /\b(what matters to you|what's important to you)\b/i,
      /\b(does that make sense|does that work|what are your thoughts)\b/i
    ];
    
    return patterns.some(pattern => pattern.test(text));
  }

  private containsSpecificNames(text: string): boolean {
    // Look for capitalized names that aren't common words
    const namePattern = /\b[A-Z][a-z]+ [A-Z][a-z]+\b/;
    return namePattern.test(text);
  }

  private containsDateDeadlines(text: string): boolean {
    const datePatterns = [
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
      /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
      /\b\d{1,2}\/\d{1,2}\/\d{4}\b/,
      /\b(next week|this week|by friday|by monday|end of week|eow)\b/i,
      /\b(deadline|due date|by when|timeline)\b/i
    ];
    
    return datePatterns.some(pattern => pattern.test(text));
  }

  private containsClearDeliverables(text: string): boolean {
    const deliverablePatterns = [
      /\b(deliverable|output|report|document|presentation|analysis)\b/i,
      /\b(will deliver|will provide|will send|will create|will build)\b/i,
      /\b(action item|next step|follow up|todo)\b/i
    ];
    
    return deliverablePatterns.some(pattern => pattern.test(text));
  }

  private containsActionLanguage(text: string): boolean {
    const actionPatterns = [
      /\b(will|shall|need to|going to|plan to|should)\b/i,
      /\b(action|task|responsibility|ownership|accountable)\b/i
    ];
    
    return actionPatterns.some(pattern => pattern.test(text));
  }

  private isSmallTalk(text: string): boolean {
    const smallTalkPatterns = [
      /\b(how are you|how's it going|how are things|good morning|good afternoon)\b/i,
      /\b(weather|weekend|vacation|holiday|family|kids)\b/i,
      /\b(traffic|commute|coffee|lunch)\b/i,
      /\b(hope you're well|hope you're doing well)\b/i,
      /\b(thanks for joining|thanks for taking the time|appreciate you)\b/i
    ];
    
    const businessPatterns = [
      /\b(agenda|meeting|discuss|review|update|status|project|deadline|deliverable)\b/i,
      /\b(budget|cost|revenue|sales|customer|client|contract)\b/i
    ];
    
    const hasSmallTalk = smallTalkPatterns.some(pattern => pattern.test(text));
    const hasBusiness = businessPatterns.some(pattern => pattern.test(text));
    
    // Only consider it small talk if it has small talk patterns and minimal business content
    return hasSmallTalk && !hasBusiness;
  }
}