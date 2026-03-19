import { join } from 'path';
import { glob } from 'glob';
import { VocalCoachDB, Meeting } from '../src/lib/db';
import { TranscriptParser } from '../src/lib/parser';
import { MetricsCalculator } from '../src/lib/metrics';
import { ScoringEngine } from '../src/lib/scorer';

const TRANSCRIPTS_DIR = '/Users/oliver/Dropbox/Oliver Vault/03-WORK/meetings/processed/';
const DB_PATH = join(__dirname, '..', 'data', 'vocal-coach.db');

async function ingestTranscripts() {
  console.log('🎤 Starting Vocal Coach Transcript Analysis...\n');
  
  // Initialize components
  const db = new VocalCoachDB(DB_PATH);
  await db.initialize();
  const parser = new TranscriptParser();
  const metricsCalculator = new MetricsCalculator();
  const scorer = new ScoringEngine();
  
  try {
    // Find all transcript files
    const transcriptFiles = await glob('*.md', { cwd: TRANSCRIPTS_DIR });
    console.log(`Found ${transcriptFiles.length} transcript files\n`);
    
    let processedCount = 0;
    let skippedCount = 0;
    const scoresSummary: Array<{filename: string, scores: Record<string, number>}> = [];
    
    for (const filename of transcriptFiles) {
      const filePath = join(TRANSCRIPTS_DIR, filename);
      
      // Check if already processed
      const existingMeeting = await db.getMeetingByFilename(filename);
      if (existingMeeting) {
        console.log(`⏭️  Skipping ${filename} (already processed)`);
        skippedCount++;
        continue;
      }
      
      try {
        console.log(`📝 Processing: ${filename}`);
        
        // Parse transcript
        const parsed = parser.parseFile(filePath);
        
        // Skip if no Rusty segments found
        if (parsed.rustySegments.length === 0) {
          console.log(`   ⚠️  No Rusty segments found - skipping`);
          skippedCount++;
          continue;
        }
        
        // Store meeting record
        const meeting: Meeting = {
          filename,
          date: parsed.metadata.date,
          duration_minutes: parsed.metadata.duration_minutes,
          participants: parsed.metadata.participants,
          participant_count: parsed.metadata.participant_count,
          meeting_type: parsed.metadata.meeting_type
        };
        
        const meetingId = await db.insertMeeting(meeting);
        
        // Calculate metrics
        const metrics = metricsCalculator.calculateMetrics(parsed);
        
        // Store metrics
        const metricEntries = [
          { meeting_id: meetingId, metric_name: 'filler_words_count', metric_value: metrics.fillerWordsCount, detail_json: JSON.stringify(metrics.fillerWordsDetails) },
          { meeting_id: meetingId, metric_name: 'filler_words_frequency', metric_value: metrics.fillerWordsFrequency, detail_json: '{}' },
          { meeting_id: meetingId, metric_name: 'talk_listen_ratio', metric_value: metrics.talkListenRatio, detail_json: '{}' },
          { meeting_id: meetingId, metric_name: 'average_words_per_turn', metric_value: metrics.averageWordsPerTurn, detail_json: '{}' },
          { meeting_id: meetingId, metric_name: 'vocabulary_diversity', metric_value: metrics.vocabularyDiversity, detail_json: '{}' },
          { meeting_id: meetingId, metric_name: 'repetition_score', metric_value: metrics.repetitionScore, detail_json: '{}' },
          { meeting_id: meetingId, metric_name: 'longest_monologue', metric_value: metrics.longestMonologue, detail_json: '{}' },
          { meeting_id: meetingId, metric_name: 'turn_count', metric_value: metrics.turnCount, detail_json: '{}' }
        ];
        
        for (const metric of metricEntries) {
          await db.insertMetric(metric);
        }
        
        // Store speaker segments
        for (let index = 0; index < parsed.speakers.length; index++) {
          const segment = parsed.speakers[index];
          await db.insertSpeakerSegment({
            meeting_id: meetingId,
            speaker: segment.speaker,
            text: segment.text,
            word_count: segment.wordCount,
            position_in_meeting: index
          });
        }
        
        // Calculate and store scores
        const scores = scorer.scoreTranscript(parsed, metrics);
        
        const scoreEntries = [
          { meeting_id: meetingId, dimension: 'time_to_ask' as const, score: scores.timeToAsk.score, evidence: scores.timeToAsk.evidence },
          { meeting_id: meetingId, dimension: 'monologue_length' as const, score: scores.monologueLength.score, evidence: scores.monologueLength.evidence },
          { meeting_id: meetingId, dimension: 'audience_tailoring' as const, score: scores.audienceTailoring.score, evidence: scores.audienceTailoring.evidence },
          { meeting_id: meetingId, dimension: 'closing_specificity' as const, score: scores.closingSpecificity.score, evidence: scores.closingSpecificity.evidence },
          { meeting_id: meetingId, dimension: 'small_talk_budget' as const, score: scores.smallTalkBudget.score, evidence: scores.smallTalkBudget.evidence }
        ];
        
        for (const score of scoreEntries) {
          await db.insertScore(score);
        }
        
        // Track for summary
        scoresSummary.push({
          filename,
          scores: {
            timeToAsk: scores.timeToAsk.score,
            monologueLength: scores.monologueLength.score,
            audienceTailoring: scores.audienceTailoring.score,
            closingSpecificity: scores.closingSpecificity.score,
            smallTalkBudget: scores.smallTalkBudget.score
          }
        });
        
        console.log(`   ✅ Processed: ${parsed.rustySegments.length} Rusty segments, ${Object.keys(metrics.fillerWordsDetails).length} filler types`);
        processedCount++;
        
        // Show first 5 scores inline for immediate feedback
        if (processedCount <= 5) {
          console.log(`   📊 Scores: Time-to-Ask=${scores.timeToAsk.score}/10, Monologue=${scores.monologueLength.score}/10, Tailoring=${scores.audienceTailoring.score}/10, Closing=${scores.closingSpecificity.score}/10, SmallTalk=${scores.smallTalkBudget.score}/10`);
        }
        
      } catch (error) {
        console.error(`   ❌ Error processing ${filename}:`, error);
        continue;
      }
    }
    
    console.log(`\n🎯 Processing Complete!`);
    console.log(`   Processed: ${processedCount} files`);
    console.log(`   Skipped: ${skippedCount} files`);
    console.log(`   Total files: ${transcriptFiles.length}`);
    
    // Show detailed summary for first 5 processed meetings
    if (scoresSummary.length > 0) {
      console.log(`\n📈 Summary of First ${Math.min(5, scoresSummary.length)} Processed Meetings:`);
      console.log('─'.repeat(120));
      console.log('File'.padEnd(50) + 'T2A'.padEnd(6) + 'Mono'.padEnd(6) + 'Tail'.padEnd(6) + 'Close'.padEnd(6) + 'Talk'.padEnd(6) + 'Avg');
      console.log('─'.repeat(120));
      
      scoresSummary.slice(0, 5).forEach(item => {
        const scores = item.scores;
        const avg = Object.values(scores).reduce((sum, score) => sum + score, 0) / 5;
        const shortName = item.filename.length > 47 ? item.filename.substring(0, 44) + '...' : item.filename;
        
        console.log(
          shortName.padEnd(50) +
          scores.timeToAsk.toString().padEnd(6) +
          scores.monologueLength.toString().padEnd(6) +
          scores.audienceTailoring.toString().padEnd(6) +
          scores.closingSpecificity.toString().padEnd(6) +
          scores.smallTalkBudget.toString().padEnd(6) +
          avg.toFixed(1)
        );
      });
      console.log('─'.repeat(120));
      
      // Calculate overall averages
      const totalScores = scoresSummary.reduce((totals, item) => {
        Object.entries(item.scores).forEach(([key, value]) => {
          totals[key] = (totals[key] || 0) + value;
        });
        return totals;
      }, {} as Record<string, number>);
      
      const avgScores = Object.fromEntries(
        Object.entries(totalScores).map(([key, total]) => [key, total / scoresSummary.length])
      );
      
      console.log('AVERAGES'.padEnd(50) +
        avgScores.timeToAsk.toFixed(1).padEnd(6) +
        avgScores.monologueLength.toFixed(1).padEnd(6) +
        avgScores.audienceTailoring.toFixed(1).padEnd(6) +
        avgScores.closingSpecificity.toFixed(1).padEnd(6) +
        avgScores.smallTalkBudget.toFixed(1).padEnd(6) +
        (Object.values(avgScores).reduce((sum, score) => sum + score, 0) / 5).toFixed(1)
      );
    }
    
  } catch (error) {
    console.error('Fatal error during ingestion:', error);
  } finally {
    db.close();
  }
}

// Ensure data directory exists
import { mkdirSync } from 'fs';
import { dirname } from 'path';
mkdirSync(dirname(DB_PATH), { recursive: true });

// Run the ingestion
ingestTranscripts().catch(console.error);