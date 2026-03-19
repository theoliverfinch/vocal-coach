import { NextResponse } from 'next/server';
import { getMeetingsWithScores } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    
    const allMeetings = await getMeetingsWithScores();
    
    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const meetings = allMeetings.slice(startIndex, endIndex);
    
    return NextResponse.json({
      meetings,
      total: allMeetings.length,
      page,
      limit,
      totalPages: Math.ceil(allMeetings.length / limit)
    });
  } catch (error) {
    console.error('Error fetching meetings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch meetings' },
      { status: 500 }
    );
  }
}