import { NextResponse } from 'next/server';
import { getMeetingsWithScores, getDimensionAverages } from '@/lib/db';
import { DashboardStats } from '@/types';

export async function GET() {
  try {
    const meetings = await getMeetingsWithScores();
    const dimensionAverages = await getDimensionAverages();
    
    // Calculate overall score (average of all dimension averages)
    const overall_score = Object.values(dimensionAverages).reduce((sum, score) => sum + score, 0) / 5;
    
    // Calculate total hours
    const total_hours = meetings.reduce((sum, meeting) => sum + meeting.duration_minutes, 0) / 60;
    
    // Calculate current streak (consecutive meetings above 7 average)
    let current_streak = 0;
    for (let i = 0; i < meetings.length; i++) {
      if (meetings[i].overall_score >= 7) {
        current_streak++;
      } else {
        break;
      }
    }
    
    const stats: DashboardStats = {
      overall_score: Math.round(overall_score * 10) / 10,
      total_meetings: meetings.length,
      total_hours: Math.round(total_hours * 10) / 10,
      current_streak,
      dimension_averages: Object.fromEntries(
        Object.entries(dimensionAverages).map(([key, value]) => [key, Math.round(value * 10) / 10])
      ) as Record<any, number>
    };
    
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch stats' },
      { status: 500 }
    );
  }
}