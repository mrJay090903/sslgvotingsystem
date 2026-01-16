"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, User, AlertCircle } from "lucide-react";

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
  const [selectedVotes, setSelectedVotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [studentName, setStudentName] = useState("");

  useEffect(() => {
    // Get student info from session storage
    const name = sessionStorage.getItem("student_name");
    const storedElectionId = sessionStorage.getItem("election_id");
    const studentId = sessionStorage.getItem("student_id");

    if (!name || !studentId || storedElectionId !== electionId) {
      router.push("/auth/student-login");
      return;
    }

    setStudentName(name);
    fetchElectionData();
  }, [electionId, router]);

  const fetchElectionData = async () => {
    const supabase = createClient();

    // Get all active positions
    const { data: positionsData, error: positionsError } = await supabase
      .from("positions")
      .select("*")
      .eq("is_active", true)
      .order("display_order");

    if (positionsError || !positionsData) {
      setError("Failed to load election data");
      setLoading(false);
      return;
    }

    // Get candidates for each position
    const positionsWithCandidates: PositionWithCandidates[] = [];

    for (const position of positionsData) {
      const { data: candidatesData } = await supabase
        .from("candidates")
        .select(
          `
          id,
          platform,
          photo_url,
          student:students(first_name, last_name),
          partylist:partylists(name, color)
        `
        )
        .eq("position_id", position.id)
        .eq("is_active", true);

      positionsWithCandidates.push({
        ...position,
        candidates: candidatesData || [],
      });
    }

    setPositions(positionsWithCandidates);
    setLoading(false);
  };

  const handleVoteSelect = (positionId: string, candidateId: string) => {
    setSelectedVotes((prev) => ({
      ...prev,
      [positionId]: candidateId,
    }));
  };

  const handleSubmit = async () => {
    // Validate all positions have votes
    const missingVotes = positions.filter((pos) => !selectedVotes[pos.id]);
    if (missingVotes.length > 0) {
      setError(`Please select a candidate for: ${missingVotes.map((p) => p.name).join(", ")}`);
      return;
    }

    if (!confirm("Are you sure you want to submit your votes? This action cannot be undone.")) {
      return;
    }

    setSubmitting(true);
    setError("");

    const supabase = createClient();
    const studentId = sessionStorage.getItem("student_id");

    try {
      // Create voting session
      const { error: sessionError } = await supabase
        .from("voting_sessions")
        .insert({
          election_id: electionId,
          student_id: studentId!,
          has_voted: false,
        });

      if (sessionError) {
        setError("You may have already voted in this election");
        setSubmitting(false);
        return;
      }

      // Submit all votes
      const votes = Object.entries(selectedVotes).map(([positionId, candidateId]) => ({
        election_id: electionId,
        student_id: studentId!,
        candidate_id: candidateId,
        position_id: positionId,
      }));

      const { error: votesError } = await supabase.from("votes").insert(votes);

      if (votesError) {
        setError("Failed to submit votes. Please try again.");
        setSubmitting(false);
        return;
      }

      // Mark voting session as completed
      await supabase
        .from("voting_sessions")
        .update({ has_voted: true, completed_at: new Date().toISOString() })
        .eq("election_id", electionId)
        .eq("student_id", studentId!);

      // Clear session storage
      sessionStorage.removeItem("student_id");
      sessionStorage.removeItem("student_name");
      sessionStorage.removeItem("election_id");

      // Redirect to success page
      router.push("/vote/success");
    } catch (err) {
      setError("An error occurred. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-purple-50">
        <p>Loading ballot...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="max-w-4xl mx-auto space-y-6 py-8">
        {/* Header */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl">Official Ballot</CardTitle>
                <CardDescription>Welcome, {studentName}</CardDescription>
              </div>
              <Badge className="bg-green-600">Election Open</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Alert>
              <AlertDescription>
                Select one candidate for each position. You cannot change your vote after submission.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        {/* Positions and Candidates */}
        {positions.map((position) => (
          <Card key={position.id}>
            <CardHeader>
              <CardTitle>{position.name}</CardTitle>
              {position.description && (
                <CardDescription>{position.description}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {position.candidates.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">
                  No candidates for this position
                </p>
              ) : (
                position.candidates.map((candidate) => {
                  const isSelected = selectedVotes[position.id] === candidate.id;
                  return (
                    <div
                      key={candidate.id}
                      onClick={() => handleVoteSelect(position.id, candidate.id)}
                      className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                            {candidate.photo_url ? (
                              <img
                                src={candidate.photo_url}
                                alt={`${candidate.student.first_name} ${candidate.student.last_name}`}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <User className="w-6 h-6 text-gray-400" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-semibold">
                              {candidate.student.first_name} {candidate.student.last_name}
                            </h4>
                            {candidate.partylist && (
                              <Badge
                                style={{
                                  backgroundColor: candidate.partylist.color,
                                  color: "white",
                                }}
                              >
                                {candidate.partylist.name}
                              </Badge>
                            )}
                            {candidate.platform && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {candidate.platform}
                              </p>
                            )}
                          </div>
                        </div>
                        {isSelected && <CheckCircle className="w-6 h-6 text-primary" />}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        ))}

        {/* Submit Button */}
        <Card>
          <CardFooter className="flex justify-between pt-6">
            <div className="text-sm text-muted-foreground">
              {Object.keys(selectedVotes).length} of {positions.length} positions selected
            </div>
            <Button
              onClick={handleSubmit}
              disabled={submitting || Object.keys(selectedVotes).length !== positions.length}
              size="lg"
            >
              {submitting ? "Submitting..." : "Submit Ballot"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
