import { NextRequest, NextResponse } from 'next/server';
import { getSpeakerSegments } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const meetingId = parseInt(id);
    
    if (isNaN(meetingId)) {
      return NextResponse.json(
        { error: 'Invalid meeting ID' },
        { status: 400 }
      );
    }
    
    const segments = await getSpeakerSegments(meetingId);
    return NextResponse.json(segments);
  } catch (error) {
    console.error('Error fetching speaker segments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch speaker segments' },
      { status: 500 }
    );
  }
}