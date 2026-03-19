import { readFileSync } from 'fs';
import { basename } from 'path';

export interface ParsedTranscript {
  filename: string;
  metadata: {
    date: string;
    duration_minutes: number;
    participants: string;
    participant_count: number;
    meeting_type: string;
  };
  speakers: SpeakerSegment[];
  rustySegments: SpeakerSegment[];
  otherSegments: SpeakerSegment[];
}

export interface SpeakerSegment {
  speaker: string;
  text: string;
  wordCount: number;
  position: number;
  isRusty: boolean;
}

export class TranscriptParser {
  private readonly fillerWords = [
    'um', 'uh', 'like', 'you know', 'right', 'basically', 'so', 'actually', 
    'literally', 'kind of', 'sort of', 'well', 'yeah', 'okay', 'hmm'
  ];

  parseFile(filePath: string): ParsedTranscript {
    const content = readFileSync(filePath, 'utf-8');
    const filename = basename(filePath);
    
    // Extract YAML frontmatter and content
    const { frontmatter, body } = this.extractFrontmatter(content);
    
    // Extract metadata from the body
    const metadata = this.extractMetadata(body, frontmatter);
    
    // Extract speaker segments from transcript section
    const speakers = this.extractSpeakerSegments(body);
    
    // Identify which segments are Rusty's
    const { rustySegments, otherSegments } = this.categorizeSegments(speakers, metadata.participants);
    
    return {
      filename,
      metadata,
      speakers,
      rustySegments,
      otherSegments
    };
  }

  private extractFrontmatter(content: string): { frontmatter: Record<string, any>, body: string } {
    const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
    
    if (!frontmatterMatch) {
      return { frontmatter: {}, body: content };
    }
    
    const frontmatterText = frontmatterMatch[1];
    const body = frontmatterMatch[2];
    
    // Simple YAML parsing for our needs
    const frontmatter: Record<string, any> = {};
    const lines = frontmatterText.split('\n');
    
    for (const line of lines) {
      if (line.includes(':')) {
        const [key, ...valueParts] = line.split(':');
        const value = valueParts.join(':').trim();
        frontmatter[key.trim()] = value.replace(/^["']|["']$/g, '');
      }
    }
    
    return { frontmatter, body };
  }

  private extractMetadata(body: string, frontmatter: Record<string, any>) {
    // Extract date from frontmatter or content
    let date = frontmatter.date || '';
    
    // Extract duration
    const durationMatch = body.match(/\*\*Duration:\*\*\s*(\d+)\s*minutes?/i);
    const duration_minutes = durationMatch ? parseInt(durationMatch[1]) : 0;
    
    // Extract participants
    const participantsMatch = body.match(/\*\*Participants:\*\*\s*(.+?)(?=\n|$)/i);
    let participants = participantsMatch ? participantsMatch[1].trim() : '';
    
    // Count participants and determine meeting type
    const participantList = participants.split(/[,;]/).map(p => p.trim()).filter(p => p.length > 0);
    const participant_count = Math.max(participantList.length, 1);
    
    const meeting_type = participant_count === 1 ? 'solo' : 
                        participant_count === 2 ? '1-on-1' : 'group';
    
    return {
      date,
      duration_minutes,
      participants,
      participant_count,
      meeting_type
    };
  }

  private extractSpeakerSegments(body: string): SpeakerSegment[] {
    const segments: SpeakerSegment[] = [];
    
    // Find transcript section
    const transcriptMatch = body.match(/## Transcript\s*\n([\s\S]*?)(?=\n##|$)/i);
    if (!transcriptMatch) {
      return segments;
    }
    
    const transcriptText = transcriptMatch[1];
    
    // Split by speaker labels (e.g., **Russell Walters:** or **Speaker 2:**)
    const speakerPattern = /\*\*(.*?):\*\*/g;
    const parts = transcriptText.split(speakerPattern);
    
    let position = 0;
    
    // Process pairs of speaker name and text
    for (let i = 1; i < parts.length; i += 2) {
      const speaker = parts[i].trim();
      const text = parts[i + 1]?.trim() || '';
      
      if (text.length > 0) {
        const wordCount = this.countWords(text);
        const isRusty = this.isRustySpeaker(speaker);
        
        segments.push({
          speaker,
          text,
          wordCount,
          position,
          isRusty
        });
        
        position++;
      }
    }
    
    return segments;
  }

  private categorizeSegments(segments: SpeakerSegment[], participants: string): { rustySegments: SpeakerSegment[], otherSegments: SpeakerSegment[] } {
    const rustySegments = segments.filter(s => s.isRusty);
    const otherSegments = segments.filter(s => !s.isRusty);
    
    // If no explicit Rusty identification and only 2 speakers, try to infer
    if (rustySegments.length === 0 && segments.length > 0) {
      const speakers = [...new Set(segments.map(s => s.speaker))];
      
      if (speakers.length === 2) {
        // Find the speaker that's not explicitly named in participants
        const namedSpeaker = speakers.find(speaker => 
          participants.toLowerCase().includes(speaker.toLowerCase()) && 
          !speaker.startsWith('Speaker ')
        );
        
        if (namedSpeaker) {
          // The other speaker is likely Rusty
          const rustyCandidate = speakers.find(s => s !== namedSpeaker);
          if (rustyCandidate) {
            segments.forEach(segment => {
              if (segment.speaker === rustyCandidate) {
                segment.isRusty = true;
              }
            });
            
            return this.categorizeSegments(segments, participants);
          }
        }
      }
    }
    
    return { rustySegments, otherSegments };
  }

  private isRustySpeaker(speaker: string): boolean {
    const rustyNames = ['russell walters', 'russell', 'rusty', 'russ', 'walters'];
    const lowerSpeaker = speaker.toLowerCase();
    
    return rustyNames.some(name => lowerSpeaker.includes(name));
  }

  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  countFillerWords(text: string): { count: number, frequency: number, details: Record<string, number> } {
    const words = text.toLowerCase().split(/\s+/);
    const details: Record<string, number> = {};
    let totalFillers = 0;
    
    for (const filler of this.fillerWords) {
      const count = words.filter(word => {
        // Remove punctuation for comparison
        const cleanWord = word.replace(/[^\w]/g, '');
        return cleanWord === filler;
      }).length;
      
      if (count > 0) {
        details[filler] = count;
        totalFillers += count;
      }
    }
    
    const totalWords = words.length;
    const frequency = totalWords > 0 ? totalFillers / totalWords : 0;
    
    return { count: totalFillers, frequency, details };
  }
}