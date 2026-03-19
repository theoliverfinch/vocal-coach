import { ParsedTranscript, SpeakerSegment } from './parser';
import { TranscriptParser } from './parser';

export interface MeetingMetrics {
  fillerWordsCount: number;
  fillerWordsFrequency: number;
  fillerWordsDetails: Record<string, number>;
  talkListenRatio: number;
  averageWordsPerTurn: number;
  vocabularyDiversity: number;
  repetitionScore: number;
  longestMonologue: number;
  turnCount: number;
  totalRustyWords: number;
  totalOtherWords: number;
}

export class MetricsCalculator {
  private parser: TranscriptParser;

  constructor() {
    this.parser = new TranscriptParser();
  }

  calculateMetrics(transcript: ParsedTranscript): MeetingMetrics {
    const { rustySegments, otherSegments } = transcript;
    
    // Calculate filler words
    const allRustyText = rustySegments.map(s => s.text).join(' ');
    const fillerAnalysis = this.parser.countFillerWords(allRustyText);
    
    // Calculate talk-to-listen ratio
    const totalRustyWords = rustySegments.reduce((sum, s) => sum + s.wordCount, 0);
    const totalOtherWords = otherSegments.reduce((sum, s) => sum + s.wordCount, 0);
    const totalWords = totalRustyWords + totalOtherWords;
    const talkListenRatio = totalWords > 0 ? totalRustyWords / totalWords : 0;
    
    // Calculate average words per turn
    const turnCount = rustySegments.length;
    const averageWordsPerTurn = turnCount > 0 ? totalRustyWords / turnCount : 0;
    
    // Calculate vocabulary diversity
    const vocabularyDiversity = this.calculateVocabularyDiversity(allRustyText);
    
    // Calculate repetition score
    const repetitionScore = this.calculateRepetitionScore(rustySegments);
    
    // Find longest monologue
    const longestMonologue = Math.max(...rustySegments.map(s => s.wordCount), 0);
    
    return {
      fillerWordsCount: fillerAnalysis.count,
      fillerWordsFrequency: fillerAnalysis.frequency,
      fillerWordsDetails: fillerAnalysis.details,
      talkListenRatio,
      averageWordsPerTurn,
      vocabularyDiversity,
      repetitionScore,
      longestMonologue,
      turnCount,
      totalRustyWords,
      totalOtherWords
    };
  }

  private calculateVocabularyDiversity(text: string): number {
    if (!text.trim()) return 0;
    
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, '') // Remove punctuation
      .split(/\s+/)
      .filter(word => word.length > 0);
    
    if (words.length === 0) return 0;
    
    const uniqueWords = new Set(words);
    return uniqueWords.size / words.length; // Type-token ratio
  }

  private calculateRepetitionScore(segments: SpeakerSegment[]): number {
    if (segments.length === 0) return 0;
    
    const phrases = new Map<string, number>();
    
    // Extract meaningful phrases (3+ words) from each segment
    for (const segment of segments) {
      const words = segment.text.toLowerCase()
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter(word => word.length > 0);
      
      // Look for repeated phrases of 3-5 words
      for (let i = 0; i <= words.length - 3; i++) {
        for (let len = 3; len <= Math.min(5, words.length - i); len++) {
          const phrase = words.slice(i, i + len).join(' ');
          
          // Skip phrases that are mostly common words
          if (!this.isContentfulPhrase(phrase)) continue;
          
          phrases.set(phrase, (phrases.get(phrase) || 0) + 1);
        }
      }
    }
    
    // Calculate repetition ratio
    let totalPhrases = 0;
    let repeatedPhrases = 0;
    
    for (const [phrase, count] of phrases.entries()) {
      totalPhrases += count;
      if (count > 1) {
        repeatedPhrases += count - 1; // Count extra occurrences as repetitions
      }
    }
    
    return totalPhrases > 0 ? repeatedPhrases / totalPhrases : 0;
  }

  private isContentfulPhrase(phrase: string): boolean {
    const commonWords = new Set([
      'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
      'by', 'from', 'up', 'about', 'into', 'through', 'during', 'before',
      'after', 'above', 'below', 'between', 'among', 'this', 'that', 'these',
      'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her',
      'us', 'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'am',
      'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
      'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
      'can', 'must', 'shall', 'a', 'an'
    ]);
    
    const words = phrase.split(' ');
    const contentfulWords = words.filter(word => !commonWords.has(word));
    
    // Phrase must have at least 2 contentful words
    return contentfulWords.length >= 2;
  }
}