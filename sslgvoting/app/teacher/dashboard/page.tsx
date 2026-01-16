"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, Vote, LogOut } from "lucide-react";

interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalVotes: number;
  activeElection: any | null;
  votingPercentage: number;
}

export default function TeacherDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    activeStudents: 0,
    totalVotes: 0,
    activeElection: null,
    votingPercentage: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.push("/auth/login?role=teacher");
        return;
      }

      const { data: userData } = await supabase
        .from("users")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!userData || userData.role !== "teacher") {
        router.push("/");
        return;
      }

      fetchStats();
    };

    checkAuth();
  }, [router]);

  const fetchStats = async () => {
    const supabase = createClient();

    const { count: totalStudents } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true });

    const { count: activeStudents } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true);

    const { data: elections } = await supabase
      .from("elections")
      .select("*")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(1);

    const activeElection = elections && elections.length > 0 ? elections[0] : null;

    let totalVotes = 0;
    let votingPercentage = 0;

    if (activeElection) {
      const { count } = await supabase
        .from("voting_sessions")
        .select("*", { count: "exact", head: true })
        .eq("election_id", activeElection.id)
        .eq("has_voted", true);

      totalVotes = count || 0;
      votingPercentage = activeStudents ? (totalVotes / activeStudents) * 100 : 0;
    }

    setStats({
      totalStudents: totalStudents || 0,
      activeStudents: activeStudents || 0,
      totalVotes,
      activeElection,
      votingPercentage,
    });

    setLoading(false);
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-slate-900">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div>
              <h1 className="text-xl font-bold text-white">SSLG Teacher Dashboard</h1>
            </div>
            <Button variant="ghost" onClick={handleLogout} className="text-white hover:bg-slate-800">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* Welcome */}
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Welcome, Teacher</h2>
            <p className="text-slate-600">Monitor election progress and view statistics</p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-white border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-900">Total Students</CardTitle>
                <Users className="h-4 w-4 text-sky-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{stats.totalStudents}</div>
                <p className="text-xs text-slate-600">{stats.activeStudents} active</p>
              </CardContent>
            </Card>

            <Card className="bg-white border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-900">Total Votes</CardTitle>
                <Vote className="h-4 w-4 text-sky-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-900">{stats.totalVotes}</div>
                <p className="text-xs text-slate-600">
                  {stats.votingPercentage.toFixed(1)}% turnout
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-900">Election Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  <Badge className={stats.activeElection ? "bg-sky-400 text-slate-900 hover:bg-sky-500" : "bg-slate-400 text-white"}>
                    {stats.activeElection ? "OPEN" : "CLOSED"}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  {stats.activeElection?.title || "No active election"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Active Election Details */}
          {stats.activeElection && (
            <Card className="bg-white border-slate-200">
              <CardHeader>
                <CardTitle className="text-slate-900">Active Election</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">{stats.activeElection.title}</h3>
                    <p className="text-sm text-slate-600">
                      {stats.activeElection.description}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Start Date</p>
                      <p className="text-sm">
                        {new Date(stats.activeElection.start_date).toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">End Date</p>
                      <p className="text-sm">
                        {new Date(stats.activeElection.end_date).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium">Voting Progress</p>
                      <p className="text-sm text-muted-foreground">
                        {stats.totalVotes} / {stats.activeStudents} students voted
                      </p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-green-600 h-2.5 rounded-full transition-all"
                        style={{ width: `${stats.votingPercentage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Info Card */}
          <Card>
            <CardHeader>
              <CardTitle>Teacher Access</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                As a teacher, you have read-only access to monitor election progress and view statistics. 
                Contact your administrator for full management access.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
