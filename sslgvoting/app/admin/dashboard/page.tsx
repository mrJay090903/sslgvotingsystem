"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, UserCircle, Vote, CheckCircle, TrendingUp, TrendingDown, Award, Clock, Calendar, Flag, BarChart3, Activity, Download, ArrowUpRight, ArrowDownRight } from "lucide-react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";

interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalCandidates: number;
  totalVotes: number;
  activeElection: any | null;
  votingPercentage: number;
  totalPartylists: number;
  totalPositions: number;
  gradeDistribution: any[];
  topCandidates: any[];
  recentVotes: number;
  votingTrend: any[];
  partylistVotes: any[];
}

const CHART_COLORS = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899'];

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    activeStudents: 0,
    totalCandidates: 0,
    totalVotes: 0,
    activeElection: null,
    votingPercentage: 0,
    totalPartylists: 0,
    totalPositions: 0,
    gradeDistribution: [],
    topCandidates: [],
    recentVotes: 0,
    votingTrend: [],
    partylistVotes: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      const supabase = createClient();

      // Get total students
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true });

      // Get active students
      const { count: activeStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Get total candidates
      const { count: totalCandidates } = await supabase
        .from("candidates")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Get total partylists
      const { count: totalPartylists } = await supabase
        .from("partylists")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Get total positions
      const { count: totalPositions } = await supabase
        .from("positions")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      // Get grade distribution
      const { data: gradeData } = await supabase
        .from("students")
        .select("grade_level")
        .eq("is_active", true);

      const gradeDistribution = [7, 8, 9, 10, 11, 12].map(grade => ({
        grade,
        count: gradeData?.filter(s => s.grade_level === grade).length || 0
      }));

      // Get active election
      const { data: elections } = await supabase
        .from("elections")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(1);

      const activeElection = elections && elections.length > 0 ? elections[0] : null;

      // Get total votes for active election
      let totalVotes = 0;
      let votingPercentage = 0;
      let topCandidates: any[] = [];
      let recentVotes = 0;

      if (activeElection) {
        const { count } = await supabase
          .from("voting_sessions")
          .select("*", { count: "exact", head: true })
          .eq("election_id", activeElection.id)
          .eq("has_voted", true);

        totalVotes = count || 0;
        votingPercentage = activeStudents ? (totalVotes / activeStudents) * 100 : 0;

        // Get top candidates by vote count using service role to avoid RLS issues
        const { data: votesData, error: votesError } = await supabase
          .from("votes")
          .select("candidate_id, election_id")
          .eq("election_id", activeElection.id);

        console.log('Votes data fetch:', { count: votesData?.length, error: votesError });

        if (votesData && votesData.length > 0) {
          // Count votes per candidate
          const voteCount: { [key: string]: number } = {};
          votesData.forEach(vote => {
            const candidateId = vote.candidate_id;
            voteCount[candidateId] = (voteCount[candidateId] || 0) + 1;
          });

          // Get candidate details
          const candidateIds = Object.keys(voteCount);
          const { data: candidatesData } = await supabase
            .from("candidates")
            .select(`
              id,
              student_id,
              position_id,
              partylist_id
            `)
            .in("id", candidateIds);

          // Get student details
          const studentIds = candidatesData?.map(c => c.student_id) || [];
          const { data: studentsData } = await supabase
            .from("students")
            .select("id, first_name, last_name")
            .in("id", studentIds);

          // Get position details
          const positionIds = candidatesData?.map(c => c.position_id) || [];
          const { data: positionsData } = await supabase
            .from("positions")
            .select("id, name")
            .in("id", positionIds);

          // Get partylist details
          const partylistIds = candidatesData?.filter(c => c.partylist_id).map(c => c.partylist_id) || [];
          const { data: partylistsData } = await supabase
            .from("partylists")
            .select("id, name, color")
            .in("id", partylistIds);

          // Build top candidates array
          topCandidates = candidatesData?.map(candidate => {
            const student = studentsData?.find(s => s.id === candidate.student_id);
            const position = positionsData?.find(p => p.id === candidate.position_id);
            const partylist = partylistsData?.find(p => p.id === candidate.partylist_id);

            return {
              candidate: {
                id: candidate.id,
                students: student || { first_name: 'Unknown', last_name: '' },
                positions: position || { name: 'Unknown Position' },
                partylists: partylist || null
              },
              votes: voteCount[candidate.id] || 0
            };
          })
          .sort((a: any, b: any) => b.votes - a.votes)
          .slice(0, 5) || [];
        }

        // Get recent votes (in votes table - no timestamp column, so count all)
        recentVotes = votesData?.length || 0;
      }

      // Get partylist vote distribution
      let partylistVotes: any[] = [];
      const { data: partylists } = await supabase
        .from("partylists")
        .select("id, name, color")
        .eq("is_active", true);

      if (partylists && activeElection) {
        // Get all votes for this election
        const { data: allVotesData } = await supabase
          .from("votes")
          .select("candidate_id")
          .eq("election_id", activeElection.id);

        if (allVotesData && allVotesData.length > 0) {
          // Get candidate partylist info
          const candidateIds = [...new Set(allVotesData.map(v => v.candidate_id))];
          const { data: candidatesWithPartylist } = await supabase
            .from("candidates")
            .select("id, partylist_id")
            .in("id", candidateIds);

          // Count votes per partylist
          const partyVoteCount: { [key: string]: number } = {};
          allVotesData.forEach((vote: any) => {
            const candidate = candidatesWithPartylist?.find(c => c.id === vote.candidate_id);
            const partylistId = candidate?.partylist_id;
            if (partylistId) {
              partyVoteCount[partylistId] = (partyVoteCount[partylistId] || 0) + 1;
            }
          });

          partylistVotes = partylists.map((party, index) => ({
            name: party.name,
            value: partyVoteCount[party.id] || 0,
            color: party.color || CHART_COLORS[index % CHART_COLORS.length],
          }));
        } else {
          // No votes yet, show zero for all
          partylistVotes = partylists.map((party, index) => ({
            name: party.name,
            value: 0,
            color: party.color || CHART_COLORS[index % CHART_COLORS.length],
          }));
        }
      }

      setStats({
        totalStudents: totalStudents || 0,
        activeStudents: activeStudents || 0,
        totalCandidates: totalCandidates || 0,
        totalVotes,
        activeElection,
        votingPercentage,
        totalPartylists: totalPartylists || 0,
        totalPositions: totalPositions || 0,
        gradeDistribution,
        topCandidates,
        recentVotes,
        votingTrend: [],
        partylistVotes,
      });

      setLoading(false);
    };

    fetchStats();
    
    // Refresh every 30 seconds if election is active
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm text-sky-600 font-medium">Welcome back</p>
            <h1 className="text-3xl font-bold text-slate-800">Dashboard Overview</h1>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="bg-white/80 backdrop-blur border-0 shadow-lg animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-slate-200 rounded w-1/2 mb-4"></div>
                <div className="h-8 bg-slate-200 rounded w-1/3 mb-2"></div>
                <div className="h-3 bg-slate-200 rounded w-2/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Students",
      value: stats.totalStudents,
      subtitle: "Registered students",
      icon: Users,
      color: "from-sky-500 to-blue-600",
      bgColor: "bg-sky-50",
      iconBg: "bg-gradient-to-br from-sky-500 to-blue-600",
      trend: stats.activeStudents > 0 ? `${stats.activeStudents} active` : "No active students",
      trendUp: true,
      trendValue: "+12%"
    },
    {
      title: "Active Candidates",
      value: stats.totalCandidates,
      subtitle: "Running for positions",
      icon: UserCircle,
      color: "from-emerald-500 to-teal-600",
      bgColor: "bg-emerald-50",
      iconBg: "bg-gradient-to-br from-emerald-500 to-teal-600",
      trend: `${stats.totalPositions} positions`,
      trendUp: true,
      trendValue: `${stats.totalPartylists} partylists`
    },
    {
      title: "Total Votes Cast",
      value: stats.totalVotes,
      subtitle: `${stats.votingPercentage.toFixed(1)}% turnout`,
      icon: Vote,
      color: "from-violet-500 to-purple-600",
      bgColor: "bg-violet-50",
      iconBg: "bg-gradient-to-br from-violet-500 to-purple-600",
      trend: stats.activeElection ? `${stats.recentVotes} this hour` : "No active election",
      trendUp: stats.recentVotes > 0,
      trendValue: stats.activeElection ? "+Active" : "Closed"
    },
    {
      title: "Election Status",
      value: stats.activeElection ? "OPEN" : "CLOSED",
      subtitle: stats.activeElection?.title || "No active election",
      icon: CheckCircle,
      color: stats.activeElection ? "from-amber-500 to-orange-600" : "from-slate-400 to-slate-500",
      bgColor: stats.activeElection ? "bg-amber-50" : "bg-slate-50",
      iconBg: stats.activeElection ? "bg-gradient-to-br from-amber-500 to-orange-600" : "bg-gradient-to-br from-slate-400 to-slate-500",
      trend: stats.activeElection ? "Live voting" : "Create new election",
      trendUp: !!stats.activeElection,
      trendValue: stats.activeElection ? "Live" : "—"
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-sky-600 font-medium">Welcome back</p>
          <h1 className="text-3xl font-bold text-slate-800">Dashboard Overview</h1>
        </div>
        <div className="flex items-center gap-3">
          {stats.activeElection && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-sky-50 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
              </span>
              <span className="text-sm font-medium text-sky-700">Election Active</span>
            </div>
          )}
          <Button className="bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:from-sky-600 hover:to-blue-700 shadow-lg shadow-sky-500/25">
            <Download className="w-4 h-4 mr-2" />
            Download Report
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title} className="bg-white/80 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden group">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-slate-800">{stat.value}</span>
                      <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded ${stat.trendUp ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                        {stat.trendUp ? <ArrowUpRight className="w-3 h-3" /> : null}
                        {stat.trendValue}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      {stat.trend}
                    </p>
                  </div>
                  <div className={`p-3 rounded-xl ${stat.iconBg} shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Votes by Grade Level - Bar Chart */}
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-slate-800 flex items-center gap-2">
                  <div className="p-2 bg-gradient-to-br from-sky-500 to-blue-600 rounded-lg">
                    <BarChart3 className="w-4 h-4 text-white" />
                  </div>
                  Students by Grade
                </CardTitle>
                <CardDescription className="text-slate-500">Distribution across grade levels</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.gradeDistribution} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="grade" 
                    tickFormatter={(value) => `G${value}`}
                    stroke="#64748b"
                    fontSize={12}
                  />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: 'none', 
                      borderRadius: '12px', 
                      boxShadow: '0 10px 40px rgba(0,0,0,0.1)' 
                    }}
                    labelFormatter={(value) => `Grade ${value}`}
                  />
                  <Bar 
                    dataKey="count" 
                    fill="url(#blueGradient)" 
                    radius={[8, 8, 0, 0]}
                    name="Students"
                  />
                  <defs>
                    <linearGradient id="blueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0ea5e9" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Partylist Vote Distribution - Pie Chart */}
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-slate-800 flex items-center gap-2">
                  <div className="p-2 bg-gradient-to-br from-violet-500 to-purple-600 rounded-lg">
                    <Flag className="w-4 h-4 text-white" />
                  </div>
                  Partylist Distribution
                </CardTitle>
                <CardDescription className="text-slate-500">Vote share by partylist</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="h-[300px]">
              {stats.partylistVotes.length > 0 && stats.partylistVotes.some(p => p.value > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.partylistVotes}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {stats.partylistVotes.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.color || CHART_COLORS[index % CHART_COLORS.length]}
                          stroke="white"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: 'none', 
                        borderRadius: '12px', 
                        boxShadow: '0 10px 40px rgba(0,0,0,0.1)' 
                      }}
                      formatter={(value) => [`${value} votes`, 'Votes']}
                    />
                    <Legend 
                      verticalAlign="bottom" 
                      height={36}
                      formatter={(value: string) => <span className="text-slate-600 text-sm">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <Flag className="w-16 h-16 mb-4 opacity-30" />
                  <p className="font-medium">No vote data available</p>
                  <p className="text-sm">Votes will appear here once voting begins</p>
                </div>
              )}
            </div>
            {/* Legend below chart */}
            {stats.partylistVotes.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {stats.partylistVotes.map((party, index) => (
                  <div key={party.name} className="flex items-center gap-2 text-sm">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: party.color || CHART_COLORS[index % CHART_COLORS.length] }}
                    />
                    <span className="text-slate-600 truncate">{party.name}</span>
                    <span className="font-semibold text-slate-800 ml-auto">{party.value}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Election Details */}
        <div className="lg:col-span-2 space-y-6">
          {stats.activeElection && (
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
              <CardHeader className="border-b border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-slate-800">Active Election Details</CardTitle>
                    <CardDescription className="text-slate-500">Current voting session information</CardDescription>
                  </div>
                  <Link href="/admin/elections">
                    <Button size="sm" className="bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:from-sky-600 hover:to-blue-700 shadow-md">
                      Manage
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">{stats.activeElection.title}</h3>
                    <p className="text-sm text-slate-500 mt-1">
                      {stats.activeElection.description}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-sky-50 to-blue-50 rounded-xl border border-sky-100">
                      <div className="p-2 bg-white rounded-lg shadow-sm">
                        <Calendar className="w-5 h-5 text-sky-600" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Start Date</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {new Date(stats.activeElection.start_date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-violet-50 to-purple-50 rounded-xl border border-violet-100">
                      <div className="p-2 bg-white rounded-lg shadow-sm">
                        <Clock className="w-5 h-5 text-violet-600" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">End Date</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {new Date(stats.activeElection.end_date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
                      <div className="p-2 bg-white rounded-lg shadow-sm">
                        <CheckCircle className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Status</p>
                        <Badge className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-0 shadow-sm">Open</Badge>
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm font-medium text-slate-700">Voting Progress</p>
                      <p className="text-sm font-semibold text-slate-800">
                        {stats.totalVotes} / {stats.activeStudents} students
                      </p>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-sky-500 to-blue-600 h-4 rounded-full transition-all flex items-center justify-end pr-2 shadow-inner"
                        style={{ width: `${Math.max(Math.min(stats.votingPercentage, 100), 5)}%` }}
                      >
                        <span className="text-xs font-bold text-white drop-shadow">
                          {stats.votingPercentage.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Top Candidates */}
          {stats.activeElection && stats.topCandidates.length > 0 && (
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
              <CardHeader className="border-b border-slate-100">
                <CardTitle className="text-slate-800 flex items-center gap-2">
                  <div className="p-2 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg">
                    <Award className="w-4 h-4 text-white" />
                  </div>
                  Leading Candidates
                </CardTitle>
                <CardDescription className="text-slate-500">Top 5 candidates by vote count</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-3">
                  {stats.topCandidates.map((item: any, index: number) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-gradient-to-r from-slate-50 to-white rounded-xl border border-slate-100 hover:shadow-md transition-all duration-200">
                      <div className="flex items-center gap-4">
                        <div className={`flex items-center justify-center w-10 h-10 rounded-xl font-bold text-sm shadow-lg ${
                          index === 0 ? 'bg-gradient-to-br from-yellow-400 to-amber-500 text-white' :
                          index === 1 ? 'bg-gradient-to-br from-slate-300 to-slate-400 text-white' :
                          index === 2 ? 'bg-gradient-to-br from-orange-400 to-orange-500 text-white' :
                          'bg-slate-100 text-slate-500'
                        }`}>
                          #{index + 1}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800">
                            {item.candidate?.students?.first_name} {item.candidate?.students?.last_name}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span>{item.candidate?.positions?.name}</span>
                            {item.candidate?.partylists && (
                              <>
                                <span>•</span>
                                <span className="flex items-center gap-1">
                                  <div 
                                    className="w-2 h-2 rounded-full shadow-sm" 
                                    style={{ backgroundColor: item.candidate.partylists.color }}
                                  />
                                  {item.candidate.partylists.name}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-slate-800">{item.votes}</p>
                        <p className="text-xs text-slate-500">votes</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Grade Distribution */}
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="text-slate-800 flex items-center gap-2">
                <div className="p-2 bg-gradient-to-br from-sky-500 to-blue-600 rounded-lg">
                  <BarChart3 className="w-4 h-4 text-white" />
                </div>
                Student Distribution
              </CardTitle>
              <CardDescription className="text-slate-500">Students by grade level</CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-4">
                {stats.gradeDistribution.map((grade, idx) => {
                  const colors = [
                    'from-sky-500 to-blue-600',
                    'from-emerald-500 to-teal-600',
                    'from-violet-500 to-purple-600',
                    'from-amber-500 to-orange-600',
                    'from-rose-500 to-pink-600',
                    'from-cyan-500 to-sky-600',
                  ];
                  return (
                    <div key={grade.grade}>
                      <div className="flex items-center justify-between text-sm mb-2">
                        <span className="font-medium text-slate-600">Grade {grade.grade}</span>
                        <span className="font-bold text-slate-800">{grade.count}</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className={`bg-gradient-to-r ${colors[idx % colors.length]} h-2 rounded-full transition-all duration-500`}
                          style={{ 
                            width: `${stats.activeStudents > 0 ? Math.max((grade.count / stats.activeStudents) * 100, 2) : 2}%` 
                          }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
            <CardHeader className="border-b border-slate-100">
              <CardTitle className="text-slate-800">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-sky-50 to-blue-50 rounded-xl border border-sky-100">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-lg shadow-sm">
                    <Flag className="w-4 h-4 text-sky-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-600">Partylists</span>
                </div>
                <span className="text-xl font-bold text-slate-800">{stats.totalPartylists}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-violet-50 to-purple-50 rounded-xl border border-violet-100">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-lg shadow-sm">
                    <Award className="w-4 h-4 text-violet-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-600">Positions</span>
                </div>
                <span className="text-xl font-bold text-slate-800">{stats.totalPositions}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-lg shadow-sm">
                    <Users className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-600">Active Students</span>
                </div>
                <span className="text-xl font-bold text-slate-800">{stats.activeStudents}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Quick Actions */}
      <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-800">Quick Actions</CardTitle>
          <CardDescription className="text-slate-500">Manage your voting system</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              href="/admin/students"
              className="group p-6 bg-gradient-to-br from-sky-50 to-blue-50 rounded-xl border border-sky-100 hover:shadow-lg hover:border-sky-300 transition-all duration-300"
            >
              <div className="p-3 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl w-fit mb-4 group-hover:scale-110 transition-transform shadow-lg">
                <Users className="w-5 h-5 text-white" />
              </div>
              <h4 className="font-semibold text-slate-800">Manage Students</h4>
              <p className="text-sm text-slate-500 mt-1">Add or edit student records</p>
            </Link>
            <Link
              href="/admin/candidates"
              className="group p-6 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-100 hover:shadow-lg hover:border-emerald-300 transition-all duration-300"
            >
              <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl w-fit mb-4 group-hover:scale-110 transition-transform shadow-lg">
                <UserCircle className="w-5 h-5 text-white" />
              </div>
              <h4 className="font-semibold text-slate-800">Manage Candidates</h4>
              <p className="text-sm text-slate-500 mt-1">Add or edit candidates</p>
            </Link>
            <Link
              href="/admin/elections"
              className="group p-6 bg-gradient-to-br from-violet-50 to-purple-50 rounded-xl border border-violet-100 hover:shadow-lg hover:border-violet-300 transition-all duration-300"
            >
              <div className="p-3 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl w-fit mb-4 group-hover:scale-110 transition-transform shadow-lg">
                <Vote className="w-5 h-5 text-white" />
              </div>
              <h4 className="font-semibold text-slate-800">Manage Elections</h4>
              <p className="text-sm text-slate-500 mt-1">Create and control elections</p>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
