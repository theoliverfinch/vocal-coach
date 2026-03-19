import { NextResponse } from 'next/server';
import { getMeetingsWithScores } from '@/lib/db';
import { TrendData, Dimension } from '@/types';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('start');
    const endDate = searchParams.get('end');
    
    let meetings = await getMeetingsWithScores();
    
    // Filter by date range if provided
    if (startDate) {
      meetings = meetings.filter(m => m.date >= startDate);
    }
    if (endDate) {
      meetings = meetings.filter(m => m.date <= endDate);
    }
    
    // Sort by date
    meetings.sort((a, b) => a.date.localeCompare(b.date));
    
    // Group scores by date and dimension
    const trendData: TrendData[] = meetings.map(meeting => {
      const dataPoint: TrendData = {
        date: meeting.date,
        overall_score: meeting.overall_score
      };
      
      // Add dimension scores
      meeting.scores.forEach(score => {
        dataPoint[score.dimension] = score.score;
      });
      
      return dataPoint;
    });
    
    // Calculate 7-meeting moving averages
    const movingAverages: TrendData[] = [];
    const windowSize = Math.min(7, meetings.length);
    
    for (let i = windowSize - 1; i < trendData.length; i++) {
      const window = trendData.slice(i - windowSize + 1, i + 1);
      const avgPoint: TrendData = {
        date: trendData[i].date
      };
      
      // Calculate moving average for each dimension
      const dimensions: Dimension[] = ['time_to_ask', 'monologue_length', 'audience_tailoring', 'closing_specificity', 'small_talk_budget'];
      
      dimensions.forEach(dimension => {
        const scores = window.map(w => w[dimension]).filter(s => typeof s === 'number') as number[];
        if (scores.length > 0) {
          avgPoint[`${dimension}_ma`] = scores.reduce((sum, score) => sum + score, 0) / scores.length;
        }
      });
      
      movingAverages.push(avgPoint);
    }
    
    return NextResponse.json({
      trends: trendData,
      movingAverages: movingAverages
    });
  } catch (error) {
    console.error('Error fetching trends:', error);
    return NextResponse.json(
      { error: 'Failed to fetch trends' },
      { status: 500 }
    );
  }
}