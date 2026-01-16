"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ShieldCheck, 
  Users, 
  Vote, 
  CheckCircle2, 
  Lock, 
  BarChart3, 
  Zap,
  ArrowRight,
  Eye,
  EyeOff
} from "lucide-react";
import { SplitText } from "@/components/react-bits/SplitText";
import { BlurFade } from "@/components/react-bits/BlurFade";
import { GradientText } from "@/components/react-bits/GradientText";
import { RotatingText } from "@/components/react-bits/RotatingText";
import { Particles } from "@/components/react-bits/Particles";
import { ShinyButton } from "@/components/react-bits/ShinyButton";
import { Magnetic } from "@/components/react-bits/Magnetic";

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("student");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Student login state
  const [studentId, setStudentId] = useState("");
  
  // Admin login state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch('/api/students/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Invalid Student ID");
        setLoading(false);
        return;
      }

      sessionStorage.setItem("student_id", data.student.id);
      sessionStorage.setItem("student_name", data.student["Full Name"]);
      sessionStorage.setItem("election_id", data.election.id);

      router.push(`/vote/${data.election.id}`);
    } catch {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();

      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("email, role")
        .eq("username", username)
        .eq("role", "admin")
        .single();

      if (userError || !userData) {
        setError("Invalid username or password");
        setLoading(false);
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: userData.email,
        password: password,
      });

      if (signInError) {
        setError("Invalid username or password");
        setLoading(false);
        return;
      }

      router.push("/admin/dashboard");
    } catch {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50">
      {/* Navigation */}
      <motion.nav 
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="border-b border-sky-100 bg-white/80 backdrop-blur-md sticky top-0 z-50"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Magnetic>
              <div className="flex items-center space-x-2 cursor-pointer">
                <motion.div 
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.5 }}
                  className="p-2 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl"
                >
                  <Vote className="w-6 h-6 text-white" />
                </motion.div>
                <span className="text-xl font-bold bg-gradient-to-r from-sky-600 to-blue-600 bg-clip-text text-transparent">
                  SSLG Voting
                </span>
              </div>
            </Magnetic>
            <div className="hidden md:flex items-center space-x-6">
              <Magnetic>
                <a href="#features" className="text-slate-600 hover:text-sky-600 transition-colors font-medium">
                  Features
                </a>
              </Magnetic>
              <Magnetic>
                <a href="#login" className="text-slate-600 hover:text-sky-600 transition-colors font-medium">
                  Login
                </a>
              </Magnetic>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section with Integrated Login */}
      <section className="relative overflow-hidden">
        {/* Animated Particles Background */}
        <Particles 
          className="opacity-40"
          quantity={80}
          color="#0ea5e9"
          staticity={30}
          ease={80}
        />
        
        <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-96 h-96 bg-sky-200/50 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 w-96 h-96 bg-blue-200/50 rounded-full blur-3xl"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div className="space-y-8">
              <div className="space-y-4">
                <BlurFade delay={0.1}>
                  <motion.div 
                    whileHover={{ scale: 1.05 }}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-sky-100 text-sky-700 rounded-full text-sm font-medium cursor-default"
                  >
                    <motion.div
                      animate={{ rotate: [0, 360] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    >
                      <Zap className="w-4 h-4" />
                    </motion.div>
                    Fast & Secure Voting
                  </motion.div>
                </BlurFade>
                
                <h1 className="text-4xl lg:text-5xl font-bold text-slate-900 leading-tight">
                  <SplitText text="Your Voice," delay={0.2} />
                  <br />
                  <GradientText 
                    colors={["#0ea5e9", "#3b82f6", "#6366f1", "#0ea5e9"]}
                    animationSpeed={4}
                    className="text-4xl lg:text-5xl font-bold"
                  >
                    <RotatingText 
                      words={[
                        { text: "Your Vote" },
                        { text: "Your Choice" },
                        { text: "Your Future" },
                      ]}
                      interval={2500}
                    />
                  </GradientText>
                </h1>
                
                <BlurFade delay={0.4}>
                  <p className="text-lg text-slate-600 max-w-lg">
                    Empowering student democracy with a secure, transparent, and easy-to-use voting system for SSLG elections.
                  </p>
                </BlurFade>
              </div>

              {/* Quick Stats */}
              <BlurFade delay={0.5}>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { value: "100%", label: "Secure" },
                    { value: "Real-time", label: "Results" },
                    { value: "Easy", label: "To Use" },
                  ].map((stat, index) => (
                    <motion.div
                      key={stat.label}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 + index * 0.1 }}
                      whileHover={{ scale: 1.05, y: -5 }}
                      className="text-center p-4 bg-white/80 backdrop-blur rounded-2xl shadow-sm border border-sky-100 cursor-default"
                    >
                      <div className="text-2xl font-bold text-sky-600">{stat.value}</div>
                      <div className="text-xs text-slate-500">{stat.label}</div>
                    </motion.div>
                  ))}
                </div>
              </BlurFade>
            </div>

            {/* Right Content - Login Card */}
            <BlurFade delay={0.3} className="w-full max-w-md mx-auto lg:mx-0 lg:ml-auto">
              <motion.div
                id="login"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <Card className="bg-white/90 backdrop-blur-lg shadow-2xl shadow-sky-500/10 border-0 overflow-hidden">
                  <CardHeader className="text-center pb-2 pt-6">
                    <CardTitle className="text-2xl text-slate-800">Welcome</CardTitle>
                    <CardDescription className="text-slate-500">
                      Sign in to access the voting system
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                  <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 mb-6 bg-slate-100">
                      <TabsTrigger 
                        value="student" 
                        className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-600 data-[state=active]:text-white"
                      >
                        <Users className="w-4 h-4 mr-2" />
                        Student
                      </TabsTrigger>
                      <TabsTrigger 
                        value="admin"
                        className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-600 data-[state=active]:text-white"
                      >
                        <ShieldCheck className="w-4 h-4 mr-2" />
                        Admin
                      </TabsTrigger>
                    </TabsList>

                    {error && (
                      <Alert variant="destructive" className="mb-4">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    <TabsContent value="student" className="mt-0">
                      <form onSubmit={handleStudentLogin} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="studentId" className="text-slate-700">Student ID</Label>
                          <Input
                            id="studentId"
                            type="text"
                            value={studentId}
                            onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                            placeholder="Enter your Student ID"
                            required
                            disabled={loading}
                            className="h-12 text-center font-mono text-lg border-slate-200 focus:border-sky-500 focus:ring-sky-500"
                          />
                          <p className="text-xs text-slate-500 text-center">
                            No password needed - just your Student ID
                          </p>
                        </div>

                        <ShinyButton 
                          type="submit" 
                          className="w-full h-12 font-semibold" 
                          disabled={loading}
                        >
                          {loading ? (
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                              Verifying...
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              Cast Your Vote
                              <ArrowRight className="w-4 h-4" />
                            </div>
                          )}
                        </ShinyButton>
                      </form>
                    </TabsContent>

                    <TabsContent value="admin" className="mt-0">
                      <form onSubmit={handleAdminLogin} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="username" className="text-slate-700">Username</Label>
                          <Input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Enter username"
                            required
                            disabled={loading}
                            className="h-12 border-slate-200 focus:border-sky-500 focus:ring-sky-500"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="password" className="text-slate-700">Password</Label>
                          <div className="relative">
                            <Input
                              id="password"
                              type={showPassword ? "text" : "password"}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Enter password"
                              required
                              disabled={loading}
                              className="h-12 pr-12 border-slate-200 focus:border-sky-500 focus:ring-sky-500"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                            </button>
                          </div>
                        </div>

                        <ShinyButton 
                          type="submit" 
                          className="w-full h-12 font-semibold" 
                          disabled={loading}
                        >
                          {loading ? (
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                              Signing in...
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              Sign In
                              <ArrowRight className="w-4 h-4" />
                            </div>
                          )}
                        </ShinyButton>
                      </form>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </motion.div>
          </BlurFade>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <BlurFade delay={0.1}>
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-slate-900 mb-4">
                <SplitText text="Why Choose SSLG Voting?" delay={0.1} />
              </h2>
              <p className="text-slate-600 max-w-2xl mx-auto">
                Our system is designed with security, simplicity, and transparency in mind.
              </p>
            </div>
          </BlurFade>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: Lock,
                title: "Secure & Private",
                description: "Your vote is encrypted and anonymous. Only verified students can vote, and each student can only vote once.",
                gradient: "from-sky-50 to-blue-50",
                iconGradient: "from-sky-500 to-blue-600",
                shadow: "sky"
              },
              {
                icon: BarChart3,
                title: "Real-time Results",
                description: "Watch election results update live. Administrators can monitor voting progress in real-time.",
                gradient: "from-emerald-50 to-teal-50",
                iconGradient: "from-emerald-500 to-teal-600",
                shadow: "emerald"
              },
              {
                icon: CheckCircle2,
                title: "Easy to Use",
                description: "Simple interface that works on any device. Students only need their ID to vote - no complicated signup.",
                gradient: "from-violet-50 to-purple-50",
                iconGradient: "from-violet-500 to-purple-600",
                shadow: "violet"
              }
            ].map((feature, index) => (
              <BlurFade key={feature.title} delay={0.2 + index * 0.1}>
                <motion.div
                  whileHover={{ scale: 1.03, y: -8 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  <Card className={`bg-gradient-to-br ${feature.gradient} border-0 shadow-lg shadow-${feature.shadow}-500/5 hover:shadow-xl hover:shadow-${feature.shadow}-500/10 transition-all duration-300 h-full`}>
                    <CardHeader>
                      <motion.div 
                        whileHover={{ rotate: [0, -10, 10, 0] }}
                        transition={{ duration: 0.5 }}
                        className={`w-14 h-14 bg-gradient-to-br ${feature.iconGradient} rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-${feature.shadow}-500/30`}
                      >
                        <feature.icon className="w-7 h-7 text-white" />
                      </motion.div>
                      <CardTitle className="text-slate-800">{feature.title}</CardTitle>
                      <CardDescription className="text-slate-600">
                        {feature.description}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </motion.div>
              </BlurFade>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-gradient-to-br from-slate-50 to-sky-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <BlurFade delay={0.1}>
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-slate-900 mb-4">
                <SplitText text="How It Works" delay={0.1} />
              </h2>
              <p className="text-slate-600">
                Voting is quick and easy - just 3 simple steps
              </p>
            </div>
          </BlurFade>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { step: "1", title: "Enter Your ID", description: "Enter your Student ID in the login form above. No password required." },
              { step: "2", title: "Choose Candidates", description: "Review the candidates and select your preferred choice for each position." },
              { step: "3", title: "Submit Vote", description: "Review and confirm your selections. Your vote is recorded securely." },
            ].map((item, index) => (
              <BlurFade key={item.step} delay={0.2 + index * 0.15}>
                <motion.div 
                  className="text-center"
                  whileHover={{ scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  <motion.div 
                    className="w-16 h-16 bg-gradient-to-br from-sky-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-sky-500/30"
                    whileHover={{ 
                      rotate: 360,
                      scale: 1.1
                    }}
                    transition={{ duration: 0.6 }}
                  >
                    <span className="text-2xl font-bold text-white">{item.step}</span>
                  </motion.div>
                  <h3 className="text-xl font-semibold text-slate-800 mb-2">{item.title}</h3>
                  <p className="text-slate-600">{item.description}</p>
                </motion.div>
              </BlurFade>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <motion.footer 
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="py-8 bg-white border-t border-slate-100"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <Magnetic>
              <div className="flex items-center space-x-2">
                <motion.div 
                  whileHover={{ rotate: 360 }}
                  transition={{ duration: 0.5 }}
                  className="p-1.5 bg-gradient-to-br from-sky-500 to-blue-600 rounded-lg"
                >
                  <Vote className="w-4 h-4 text-white" />
                </motion.div>
                <span className="font-semibold text-slate-700">SSLG Voting System</span>
              </div>
            </Magnetic>
            <p className="text-slate-500 text-sm">
              © {new Date().getFullYear()} SSLG Voting. All rights reserved.
            </p>
          </div>
        </div>
      </motion.footer>
    </div>
  );
}
