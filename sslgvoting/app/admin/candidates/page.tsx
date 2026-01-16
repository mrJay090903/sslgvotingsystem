"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, UserCircle } from "lucide-react";

interface Candidate {
  id: string;
  platform: string | null;
  is_active: boolean;
  student: { "Full Name": string; "Student ID": string } | null;
  position: { name: string } | null;
  partylist: { name: string; color: string } | null;
}

interface Student {
  id: string;
  "Student ID": string;
  "Full Name": string;
  Grade: number;
}

interface Position {
  id: string;
  name: string;
  is_active: boolean;
}

interface Partylist {
  id: string;
  name: string;
  color: string;
  is_active: boolean;
}

export default function CandidatesPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [partylists, setPartylists] = useState<Partylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    student_id: "",
    position_id: "",
    partylist_id: "",
    platform: "",
    is_active: true,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch candidates via API
      const candidatesRes = await fetch('/api/candidates');
      const candidatesData = await candidatesRes.json();
      
      // Fetch students via API
      const studentsRes = await fetch('/api/students');
      const studentsData = await studentsRes.json();
      
      // Fetch positions via API
      const positionsRes = await fetch('/api/positions');
      const positionsData = await positionsRes.json();
      
      // Fetch partylists via API
      const partylistsRes = await fetch('/api/partylists');
      const partylistsData = await partylistsRes.json();

      setCandidates(Array.isArray(candidatesData) ? candidatesData : []);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      
      // Filter active positions and deduplicate by id
      const activePositions = Array.isArray(positionsData) 
        ? positionsData.filter((p: Position) => p.is_active) 
        : [];
      const uniquePositions = activePositions.filter(
        (pos: Position, index: number, self: Position[]) => 
          index === self.findIndex((p) => p.id === pos.id)
      );
      setPositions(uniquePositions);
      
      // Filter active partylists and deduplicate by id
      const activePartylists = Array.isArray(partylistsData) 
        ? partylistsData.filter((p: Partylist) => p.is_active) 
        : [];
      const uniquePartylists = activePartylists.filter(
        (pl: Partylist, index: number, self: Partylist[]) => 
          index === self.findIndex((p) => p.id === pl.id)
      );
      setPartylists(uniquePartylists);
    } catch (err) {
      console.error('Error fetching data:', err);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const response = await fetch('/api/candidates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: formData.student_id,
          position_id: formData.position_id,
          partylist_id: formData.partylist_id || null,
          platform: formData.platform || null,
          is_active: formData.is_active,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        alert("Error: " + result.error);
      } else {
        await fetchData();
        resetForm();
      }
    } catch (err) {
      console.error('Error creating candidate:', err);
      alert('Error creating candidate');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this candidate?")) return;

    try {
      const response = await fetch(`/api/candidates?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchData();
      }
    } catch (err) {
      console.error('Error deleting candidate:', err);
    }
  };

  const resetForm = () => {
    setFormData({
      student_id: "",
      position_id: "",
      partylist_id: "",
      platform: "",
      is_active: true,
    });
    setDialogOpen(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-sky-600 font-medium">Candidate Management</p>
            <h1 className="text-3xl font-bold text-slate-800">Candidates</h1>
          </div>
        </div>
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-8 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-slate-500">Loading candidates...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-sky-600 font-medium">Candidate Management</p>
          <h1 className="text-3xl font-bold text-slate-800">Candidates</h1>
        </div>
        <Button 
          onClick={() => setDialogOpen(true)}
          className="bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:from-sky-600 hover:to-blue-700 shadow-lg shadow-sky-500/25"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Candidate
        </Button>
      </div>

      <Card className="bg-white/80 backdrop-blur border-0 shadow-lg overflow-hidden">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-800">All Candidates ({candidates.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                <TableHead className="text-slate-600 font-semibold">Name</TableHead>
                <TableHead className="text-slate-600 font-semibold">Position</TableHead>
                <TableHead className="text-slate-600 font-semibold">Partylist</TableHead>
                <TableHead className="text-slate-600 font-semibold">Platform</TableHead>
                <TableHead className="text-slate-600 font-semibold">Status</TableHead>
                <TableHead className="text-right text-slate-600 font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {candidates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <UserCircle className="w-12 h-12 text-slate-300" />
                      <p className="font-medium">No candidates found</p>
                      <p className="text-sm">Add a candidate to get started</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                candidates.map((candidate) => (
                  <TableRow key={candidate.id} className="hover:bg-sky-50/50 transition-colors">
                    <TableCell className="font-medium text-slate-800">
                      {candidate.student?.["Full Name"] || "N/A"}
                    </TableCell>
                    <TableCell className="text-slate-600">{candidate.position?.name || "N/A"}</TableCell>
                    <TableCell>
                      {candidate.partylist ? (
                        <Badge style={{ backgroundColor: candidate.partylist.color, color: "white" }}>
                          {candidate.partylist.name}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Independent</Badge>
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-slate-600">
                      {candidate.platform || "No platform"}
                    </TableCell>
                    <TableCell>
                      <Badge className={candidate.is_active 
                        ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-0" 
                        : "bg-slate-200 text-slate-600"
                      }>
                        {candidate.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(candidate.id)}
                        className="h-8 w-8 p-0 hover:bg-red-100 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-800">Add New Candidate</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="student_id" className="text-slate-700">Student *</Label>
              <Select
                value={formData.student_id}
                onValueChange={(value) => setFormData({ ...formData, student_id: value })}
              >
                <SelectTrigger className="border-slate-200">
                  <SelectValue placeholder="Select a student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student["Full Name"]} ({student["Student ID"]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="position_id" className="text-slate-700">Position *</Label>
              <Select
                value={formData.position_id}
                onValueChange={(value) => setFormData({ ...formData, position_id: value })}
              >
                <SelectTrigger className="border-slate-200">
                  <SelectValue placeholder="Select a position" />
                </SelectTrigger>
                <SelectContent>
                  {positions.map((position) => (
                    <SelectItem key={position.id} value={position.id}>
                      {position.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="partylist_id" className="text-slate-700">Partylist (Optional)</Label>
              <Select
                value={formData.partylist_id}
                onValueChange={(value) => setFormData({ ...formData, partylist_id: value })}
              >
                <SelectTrigger className="border-slate-200">
                  <SelectValue placeholder="Select a partylist or leave empty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="independent">Independent</SelectItem>
                  {partylists.map((partylist) => (
                    <SelectItem key={partylist.id} value={partylist.id}>
                      {partylist.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="platform" className="text-slate-700">Platform</Label>
              <Textarea
                id="platform"
                value={formData.platform}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                placeholder="Enter candidate's platform or campaign message"
                rows={3}
                className="border-slate-200"
              />
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="is_active"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="rounded border-slate-300"
              />
              <Label htmlFor="is_active" className="cursor-pointer text-slate-700">
                Active Candidate
              </Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={resetForm} className="border-slate-200">
                Cancel
              </Button>
              <Button 
                type="submit"
                className="bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:from-sky-600 hover:to-blue-700"
              >
                Add Candidate
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
