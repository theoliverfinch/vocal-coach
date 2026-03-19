import { VocalCoachDB } from '../src/lib/db';
import { join } from 'path';

const DB_PATH = join(__dirname, '..', 'data', 'vocal-coach.db');

async function queryResults() {
  const db = new VocalCoachDB(DB_PATH);
  await db.initialize();
  
  try {
    // Get basic stats
    const meetings = await db.getAllMeetings();
    console.log(`📊 Database Analysis Results\n`);
    console.log(`Total meetings in database: ${meetings.length}\n`);
    
    if (meetings.length > 0) {
      // Show first 5 meetings with their scores
      console.log('First 5 Meetings with Scores:');
      console.log('─'.repeat(120));
      console.log('File'.padEnd(50) + 'T2A'.padEnd(6) + 'Mono'.padEnd(6) + 'Tail'.padEnd(6) + 'Close'.padEnd(6) + 'Talk'.padEnd(6) + 'Avg');
      console.log('─'.repeat(120));
      
      const scoresSummary = [];
      
      for (let i = 0; i < Math.min(5, meetings.length); i++) {
        const meeting = meetings[i];
        const scores = await db.getMeetingScores(meeting.id!);
        
        const scoreMap: Record<string, number> = {};
        scores.forEach(score => {
          scoreMap[score.dimension] = score.score;
        });
        
        const shortName = meeting.filename.length > 47 ? meeting.filename.substring(0, 44) + '...' : meeting.filename;
        const avg = Object.values(scoreMap).length > 0 ? 
          Object.values(scoreMap).reduce((sum, score) => sum + score, 0) / Object.values(scoreMap).length : 0;
        
        console.log(
          shortName.padEnd(50) +
          (scoreMap.time_to_ask || 0).toString().padEnd(6) +
          (scoreMap.monologue_length || 0).toString().padEnd(6) +
          (scoreMap.audience_tailoring || 0).toString().padEnd(6) +
          (scoreMap.closing_specificity || 0).toString().padEnd(6) +
          (scoreMap.small_talk_budget || 0).toString().padEnd(6) +
          avg.toFixed(1)
        );
        
        scoresSummary.push(scoreMap);
      }
      
      if (scoresSummary.length > 0) {
        console.log('─'.repeat(120));
        
        // Calculate averages
        const totalScores: Record<string, number> = {};
        scoresSummary.forEach(scores => {
          Object.entries(scores).forEach(([key, value]) => {
            totalScores[key] = (totalScores[key] || 0) + value;
          });
        });
        
        const avgScores = Object.fromEntries(
          Object.entries(totalScores).map(([key, total]) => [key, total / scoresSummary.length])
        );
        
        console.log('AVERAGES'.padEnd(50) +
          (avgScores.time_to_ask || 0).toFixed(1).padEnd(6) +
          (avgScores.monologue_length || 0).toFixed(1).padEnd(6) +
          (avgScores.audience_tailoring || 0).toFixed(1).padEnd(6) +
          (avgScores.closing_specificity || 0).toFixed(1).padEnd(6) +
          (avgScores.small_talk_budget || 0).toFixed(1).padEnd(6) +
          (Object.values(avgScores).reduce((sum, score) => sum + score, 0) / Object.values(avgScores).length).toFixed(1)
        );
      }
      
      // Show some detailed evidence for the first meeting
      const firstMeeting = meetings[0];
      const firstScores = await db.getMeetingScores(firstMeeting.id!);
      const firstMetrics = await db.getMeetingMetrics(firstMeeting.id!);
      
      console.log(`\n🔍 Detailed Analysis: ${firstMeeting.filename}`);
      console.log(`Date: ${firstMeeting.date} | Duration: ${firstMeeting.duration_minutes}min | Type: ${firstMeeting.meeting_type}`);
      console.log(`\nScoring Evidence:`);
      firstScores.forEach(score => {
        console.log(`• ${score.dimension}: ${score.score}/10`);
        console.log(`  Evidence: ${score.evidence.substring(0, 100)}...`);
      });
      
      console.log(`\nKey Metrics:`);
      firstMetrics.forEach(metric => {
        if (['filler_words_count', 'talk_listen_ratio', 'average_words_per_turn', 'vocabulary_diversity'].includes(metric.metric_name)) {
          console.log(`• ${metric.metric_name}: ${metric.metric_value.toFixed(2)}`);
        }
      });
    }
    
  } catch (error) {
    console.error('Error querying results:', error);
  } finally {
    db.close();
  }
}

queryResults().catch(console.error);