import { NextResponse } from 'next/server';
import { getMeetingsForReplay } from '@/lib/db';

export async function GET() {
  try {
    const meetings = await getMeetingsForReplay();
    
    return NextResponse.json({ 
      meetings: meetings.map(meeting => ({
        id: meeting.id,
        filename: meeting.filename,
        date: meeting.date,
        duration_minutes: meeting.duration_minutes,
        participants: meeting.participants,
        participant_count: meeting.participant_count,
        meeting_type: meeting.meeting_type
      }))
    });
  } catch (error) {
    console.error('Error fetching replay meetings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch meetings for replay' },
      { status: 500 }
    );
  }
}