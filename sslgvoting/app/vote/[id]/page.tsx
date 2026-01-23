"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  User, 
  Home, 
  Vote as VoteIcon, 
  FileText, 
  Settings, 
  LogOut,
  Bell,
  HelpCircle,
  Menu
} from "lucide-react";

interface Position {
  id: string;
  name: string;
  description: string | null;
  max_votes: number;
}

interface Candidate {
  id: string;
  platform: string | null;
  photo_url: string | null;
  vision: string | null;
  mission: string | null;
  student: {
    first_name: string;
    last_name: string;
  };
  partylist: {
    name: string;
    color: string;
  } | null;
}

interface PositionWithCandidates extends Position {
  candidates: Candidate[];
}

export default function VotePage() {
  const router = useRouter();
  const params = useParams();
  const electionId = params.id as string;

  const [positions, setPositions] = useState<PositionWithCandidates[]>([]);
  const [selectedVotes, setSelectedVotes] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentGrade, setStudentGrade] = useState<number>(0);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);

  useEffect(() => {
    // Get student info from session storage
    const name = sessionStorage.getItem("student_name");
    const grade = sessionStorage.getItem("student_grade");
    const storedElectionId = sessionStorage.getItem("election_id");
    const studentId = sessionStorage.getItem("student_id");
    const sessionToken = sessionStorage.getItem("session_token");

    console.log('Vote page loaded, checking session:', {
      hasName: !!name,
      hasGrade: !!grade,
      hasStudentId: !!studentId,
      hasSessionToken: !!sessionToken,
      electionIdMatch: storedElectionId === electionId
    });

    if (!name || !studentId || !sessionToken || storedElectionId !== electionId) {
      console.error('Missing session data, redirecting to login');
      setError("Session expired or invalid. Redirecting to login...");
      setTimeout(() => {
        router.push("/");
      }, 2000);
      return;
    }

    setStudentName(name);
    setStudentGrade(grade ? parseInt(grade) : 0);
    fetchElectionData();
  }, [electionId, router]);

  const fetchElectionData = async () => {
    const supabase = createClient();
    const grade = sessionStorage.getItem("student_grade");
    const studentGradeLevel = grade ? parseInt(grade) : 0;

    console.log("Fetching election data for grade:", studentGradeLevel);

    // Get all active positions
    const { data: positionsData, error: positionsError } = await supabase
      .from("positions")
      .select("*")
      .eq("is_active", true)
      .order("display_order");

    console.log("Positions data:", positionsData, positionsError);

    if (positionsError || !positionsData) {
      setError("Failed to load election data");
      setLoading(false);
      return;
    }

    // Get candidates for each position
    const positionsWithCandidates: PositionWithCandidates[] = [];

    for (const position of positionsData) {
      // Skip grade representatives that don't match student's grade
      const positionName = position.name.toLowerCase();
      const isGradeRep = positionName.includes('grade') && positionName.includes('representative');
      
      if (isGradeRep) {
        // Extract grade number from position name (e.g., "Grade 7 Representative" -> 7)
        const gradeMatch = position.name.match(/Grade\s+(\d+)/i);
        if (gradeMatch) {
          const repGrade = parseInt(gradeMatch[1]);
          // Only show if it matches student's grade
          if (repGrade !== studentGradeLevel) {
            console.log(`Skipping ${position.name} - student is grade ${studentGradeLevel}`);
            continue;
          }
        }
      }

      // Get candidates with separate queries to avoid RLS issues
      const { data: candidatesData, error: candidatesError } = await supabase
        .from("candidates")
        .select("*")
        .eq("position_id", position.id)
        .eq("is_active", true);

      console.log(`Raw candidates for ${position.name}:`, candidatesData, candidatesError);

      // Enrich candidates with student and partylist data
      const enrichedCandidates = [];
      if (candidatesData && candidatesData.length > 0) {
        for (const candidate of candidatesData) {
          // Get student info
          const { data: studentData } = await supabase
            .from("students")
            .select("first_name, last_name")
            .eq("id", candidate.student_id)
            .single();

          // Get partylist info if exists
          let partylistData = null;
          if (candidate.partylist_id) {
            const { data: partylist } = await supabase
              .from("partylists")
              .select("name, color")
              .eq("id", candidate.partylist_id)
              .single();
            partylistData = partylist;
          }

          enrichedCandidates.push({
            id: candidate.id,
            platform: candidate.platform,
            photo_url: candidate.photo_url,
            vision: candidate.vision,
            mission: candidate.mission,
            student: studentData || { first_name: "Unknown", last_name: "Candidate" },
            partylist: partylistData,
          });
        }
      }

      console.log(`Enriched candidates for ${position.name}:`, enrichedCandidates);

      console.log(`Enriched candidates for ${position.name}:`, enrichedCandidates);

      positionsWithCandidates.push({
        ...position,
        candidates: enrichedCandidates,
      });
    }

    console.log("Final positions with candidates:", positionsWithCandidates);
    setPositions(positionsWithCandidates);
    setLoading(false);
  };

  const handleVoteSelect = (positionId: string, candidateId: string, maxVotes: number) => {
    setSelectedVotes((prev) => {
      const currentVotes = prev[positionId] || [];
      
      // Check if candidate is already selected
      if (currentVotes.includes(candidateId)) {
        // Deselect
        return {
          ...prev,
          [positionId]: currentVotes.filter(id => id !== candidateId),
        };
      }
      
      // Check if max votes reached
      if (currentVotes.length >= maxVotes) {
        // Replace last selection if only 1 vote allowed, otherwise don't add
        if (maxVotes === 1) {
          return {
            ...prev,
            [positionId]: [candidateId],
          };
        }
        return prev; // Don't add if max reached for multiple votes
      }
      
      // Add new selection
      return {
        ...prev,
        [positionId]: [...currentVotes, candidateId],
      };
    });
  };

  const handleViewDetails = (candidate: Candidate) => {
    setSelectedCandidate(candidate);
    setDetailsDialogOpen(true);
  };

  const handleSubmit = async () => {
    // No validation needed - positions without votes are automatically abstained

    if (!confirm("Are you sure you want to submit your votes? This action cannot be undone.")) {
      return;
    }

    setSubmitting(true);
    setError("");

    const studentId = sessionStorage.getItem("student_id");
    const sessionToken = sessionStorage.getItem("session_token");

    console.log('Vote submission debug:', {
      studentId: studentId ? 'exists' : 'missing',
      sessionToken: sessionToken ? 'exists' : 'missing',
      electionId,
      votesCount: Object.keys(selectedVotes).length
    });

    if (!studentId || !sessionToken) {
      setError("Session expired. Please login again.");
      setSubmitting(false);
      setTimeout(() => {
        sessionStorage.clear();
        router.push("/");
      }, 2000);
      return;
    }

    try {
      // Submit votes through secure API - flatten array of candidate IDs
      const votes: any[] = [];
      Object.entries(selectedVotes).forEach(([positionId, candidateIds]) => {
        candidateIds.forEach(candidateId => {
          votes.push({
            election_id: electionId,
            candidate_id: candidateId,
            position_id: positionId,
          });
        });
      });

      console.log('Submitting votes:', votes.length, 'votes');

      const response = await fetch('/api/votes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          studentId,
          electionId,
          votes,
        }),
      });

      const result = await response.json();
      console.log('Vote response:', { status: response.status, result });

      if (!response.ok) {
        if (response.status === 401) {
          setError(result.error || "Your session has expired. Redirecting to login...");
          setTimeout(() => {
            sessionStorage.clear();
            router.push("/");
          }, 2000);
        } else {
          setError(result.error || "Failed to submit votes. Please try again.");
        }
        setSubmitting(false);
        return;
      }

      // Clear session storage
      sessionStorage.removeItem("student_id");
      sessionStorage.removeItem("student_name");
      sessionStorage.removeItem("student_grade");
      sessionStorage.removeItem("election_id");
      sessionStorage.removeItem("session_token");

      console.log('Vote submitted successfully, redirecting...');

      // Redirect to success page
      router.push("/vote/success");
    } catch (err) {
      console.error('Vote submission error:', err);
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-slate-600">Loading ballot...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        {/* Logo */}
        <div className="p-6">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-lg">N</span>
            </div>
            <span className="text-2xl font-bold text-slate-800">VOTE</span>
          </div>
        </div>

        {/* Profile */}
        <div className="px-6 py-4 border-b border-slate-200">
          <div className="flex flex-col items-center">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-orange-400 to-red-400 flex items-center justify-center mb-3">
              <User className="w-10 h-10 text-white" />
            </div>
            <h3 className="font-semibold text-slate-800 text-center">{studentName}</h3>
            <p className="text-xs text-slate-500">Grade {studentGrade}</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4">
          <a href="#" className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors mb-1">
            <Home className="w-5 h-5" />
            <span>Dashboard</span>
          </a>
          <a href="#" className="flex items-center gap-3 px-4 py-3 bg-indigo-600 text-white rounded-lg mb-1">
            <VoteIcon className="w-5 h-5" />
            <span>Vote</span>
          </a>
          <a href="#" className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors mb-1">
            <FileText className="w-5 h-5" />
            <span>Voters Guideline</span>
          </a>
          <a href="#" className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors mb-1">
            <Settings className="w-5 h-5" />
            <span>Settings</span>
          </a>
        </nav>

        {/* Logout */}
        <div className="px-3 py-4 border-t border-slate-200">
          <button 
            onClick={() => {
              sessionStorage.clear();
              router.push("/");
            }}
            className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors w-full"
          >
            <LogOut className="w-5 h-5" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button className="lg:hidden">
              <Menu className="w-6 h-6 text-slate-600" />
            </button>
            <div className="relative flex-1 max-w-md">
              <input 
                type="search" 
                placeholder="Search" 
                className="w-full px-4 py-2 pl-10 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <svg className="w-5 h-5 absolute left-3 top-2.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button className="relative">
              <Bell className="w-6 h-6 text-slate-600" />
            </button>
            <button>
              <HelpCircle className="w-6 h-6 text-slate-600" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-red-400 flex items-center justify-center">
                <User className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-medium text-slate-800">{studentName.split(' ')[0]}</span>
            </div>
          </div>
        </header>

        {/* Ballot Content */}
        <div className="px-8 py-6">
          {/* Title */}
          <h1 className="text-3xl font-bold text-center text-indigo-900 mb-8">
            YOU MAY NOW CAST YOUR VOTES!
          </h1>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border-2 border-red-300 text-red-800 px-6 py-4 rounded-lg mb-6 shadow-sm">
              <div className="flex items-center gap-3">
                <svg className="w-6 h-6 text-red-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="flex-1">
                  <p className="font-semibold">{error}</p>
                  {error.includes('session') && (
                    <p className="text-sm mt-1">Please log in again to continue voting.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Positions and Candidates */}
          {positions.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
              <h3 className="text-xl font-semibold text-slate-700 mb-2">No Positions Available</h3>
              <p className="text-slate-500">
                There are no active positions with candidates for this election yet.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {positions.map((position) => {
                const selectedCount = (selectedVotes[position.id] || []).length;
                const maxVotes = position.max_votes || 1;
                const isRepPosition = position.name.toLowerCase().includes('representative');
                
                return (
                  <div key={position.id} className="bg-white rounded-lg shadow-sm p-6">
                    {/* Position Header */}
                    <div className="mb-6 text-center">
                      <h2 className="text-2xl font-bold text-indigo-900 mb-1">
                        {position.name}
                      </h2>
                      <p className="text-slate-600">
                        {isRepPosition 
                          ? `You can vote for up to ${maxVotes} candidates` 
                          : "You can only vote for one candidate"}
                      </p>
                    </div>

                    {/* Candidates Grid */}
                    {position.candidates.length === 0 ? (
                      <p className="text-center text-slate-500 py-8">
                        No candidates for this position
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                        {position.candidates.map((candidate) => {
                          const isSelected = (selectedVotes[position.id] || []).includes(candidate.id);
                          
                          return (
                            <div
                              key={candidate.id}
                              className="relative bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl p-6 flex flex-col items-center"
                            >
                              {/* Photo */}
                              <div className="mb-4">
                                <div className={`w-32 h-32 rounded-full p-1 bg-gradient-to-br ${
                                  candidate.photo_url 
                                    ? 'from-orange-300 via-pink-300 to-purple-300' 
                                    : 'from-blue-300 to-purple-300'
                                }`}>
                                  <div className="w-full h-full rounded-full overflow-hidden bg-white flex items-center justify-center">
                                    {candidate.photo_url ? (
                                      <img
                                        src={candidate.photo_url}
                                        alt={`${candidate.student.first_name} ${candidate.student.last_name}`}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full bg-gradient-to-br from-orange-300 to-pink-300 flex items-center justify-center">
                                        <User className="w-16 h-16 text-white" />
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Name */}
                              <h3 className="font-bold text-slate-900 text-center mb-1">
                                {candidate.student.first_name} {candidate.student.last_name}
                              </h3>
                              
                              {/* Role/Platform */}
                              <p className="text-sm text-slate-600 text-center mb-4">
                                {candidate.partylist?.name || candidate.platform?.substring(0, 30) + '...' || 'Candidate'}
                              </p>

                              {/* Buttons */}
                              <div className="flex gap-2 w-full">
                                <Button
                                  onClick={() => handleVoteSelect(position.id, candidate.id, maxVotes)}

                                  className={`flex-1 rounded-full font-semibold ${
                                    isSelected
                                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                  }`}
                                >
                                  {isSelected ? '✓ VOTED' : 'VOTE'}
                                </Button>
                                <Button
                                  onClick={() => handleViewDetails(candidate)}
                                  variant="outline"
                                  className="flex-1 rounded-full border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                                >
                                  View Details
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {/* Submit Button */}
          {positions.length > 0 && (
            <div className="flex flex-col items-center py-8 gap-4">
              {submitting && (
                <div className="text-center mb-2">
                  <div className="inline-flex items-center gap-2 text-indigo-600">
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-sm font-medium">Submitting your votes...</span>
                  </div>
                </div>
              )}
              <Button
                onClick={handleSubmit}
                disabled={submitting}
                size="lg"
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-16 rounded-full text-lg shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? "SUBMITTING..." : "SUBMIT VOTES"}
              </Button>
            </div>
          )}
          
          {/* Reminder Text */}
          {positions.length > 0 && (
            <p className="text-center text-sm text-slate-500 pb-8">
              Double-check your choices before submitting your votes.
            </p>
          )}
        </div>
      </main>

      {/* Candidate Details Dialog */}
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedCandidate && (
            <>
              <DialogHeader>
                <div className="flex flex-col items-center space-y-4 py-4">
                  {/* Photo */}
                  <div className="w-40 h-40 rounded-full bg-gradient-to-br from-orange-300 via-pink-300 to-purple-300 p-1">
                    <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden">
                      {selectedCandidate.photo_url ? (
                        <img
                          src={selectedCandidate.photo_url}
                          alt={`${selectedCandidate.student.first_name} ${selectedCandidate.student.last_name}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-orange-300 to-pink-300 flex items-center justify-center">
                          <User className="w-20 h-20 text-white" />
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Name */}
                  <div className="text-center">
                    <DialogTitle className="text-2xl font-bold text-slate-900">
                      {selectedCandidate.student.first_name} {selectedCandidate.student.last_name}
                    </DialogTitle>
                    {selectedCandidate.partylist && (
                      <Badge
                        className="mt-2"
                        style={{
                          backgroundColor: selectedCandidate.partylist.color,
                          color: "white",
                        }}
                      >
                        {selectedCandidate.partylist.name}
                      </Badge>
                    )}
                  </div>
                </div>
              </DialogHeader>
              
              <div className="space-y-6 px-6 pb-6">
                {selectedCandidate.platform && (
                  <div>
                    <h4 className="text-sm font-bold text-slate-700 uppercase mb-2">Platform</h4>
                    <p className="text-slate-600 leading-relaxed">{selectedCandidate.platform}</p>
                  </div>
                )}
                
                {selectedCandidate.vision && (
                  <div>
                    <h4 className="text-sm font-bold text-slate-700 uppercase mb-2">Vision</h4>
                    <p className="text-slate-600 leading-relaxed">{selectedCandidate.vision}</p>
                  </div>
                )}
                
                {selectedCandidate.mission && (
                  <div>
                    <h4 className="text-sm font-bold text-slate-700 uppercase mb-2">Mission</h4>
                    <p className="text-slate-600 leading-relaxed">{selectedCandidate.mission}</p>
                  </div>
                )}
                
                {!selectedCandidate.platform && !selectedCandidate.vision && !selectedCandidate.mission && (
                  <p className="text-center text-slate-500 py-8">No additional details available.</p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
