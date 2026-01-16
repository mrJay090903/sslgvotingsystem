import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// Use service role key to bypass RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: Request) {
  try {
    const { studentId } = await request.json();

    if (!studentId) {
      return NextResponse.json({ error: 'Student ID is required' }, { status: 400 });
    }

    // Verify student exists - using "Student ID" column
    const { data: student, error: studentError } = await supabaseAdmin
      .from('students')
      .select('*')
      .eq('Student ID', studentId)
      .single();

    if (studentError || !student) {
      return NextResponse.json({ error: 'Invalid Student ID' }, { status: 404 });
    }

    // Check if there's an open election
    const { data: elections, error: electionError } = await supabaseAdmin
      .from('elections')
      .select('*')
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(1);

    if (electionError || !elections || elections.length === 0) {
      return NextResponse.json({ error: 'No active election at the moment' }, { status: 404 });
    }

    const activeElection = elections[0];

    // Check if student has already voted
    const { data: votingSession } = await supabaseAdmin
      .from('voting_sessions')
      .select('*')
      .eq('election_id', activeElection.id)
      .eq('student_id', student.id)
      .eq('has_voted', true)
      .single();

    if (votingSession) {
      return NextResponse.json({ error: 'You have already voted in this election' }, { status: 403 });
    }

    return NextResponse.json({
      student: student,
      election: activeElection,
    });
  } catch (err) {
    console.error('Server error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
