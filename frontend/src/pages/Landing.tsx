import { SignInButton, SignUpButton } from "@clerk/clerk-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  FileText, 
  Search, 
  MessageSquare, 
  Heart, 
  History, 
  Download,
  Brain,
  Zap,
  Shield,
  Users,
  ArrowRight,
  CheckCircle,
  Sparkles,
  TrendingUp,
  Lock
} from "lucide-react";

export default function Landing() {
  const features = [
    {
      icon: <Search className="h-8 w-8" />,
      title: "Smart Document Search",
      description: "Powerful semantic search across all your PDF documents with AI-powered relevance ranking."
    },
    {
      icon: <MessageSquare className="h-8 w-8" />,
      title: "AI-Powered Q&A",
      description: "Ask questions about your documents and get intelligent answers with source citations."
    },
    {
      icon: <FileText className="h-8 w-8" />,
      title: "PDF Viewer & Analysis",
      description: "View PDFs directly in the browser with integrated summarization and analysis tools."
    },
    {
      icon: <Heart className="h-8 w-8" />,
      title: "Favorites Management",
      description: "Save important documents to your favorites for quick access and organization."
    },
    {
      icon: <History className="h-8 w-8" />,
      title: "Search History",
      description: "Track your search queries and easily revisit previous research sessions."
    },
    {
      icon: <Download className="h-8 w-8" />,
      title: "Document Download",
      description: "Download any document directly from the platform with a single click."
    }
  ];

  const benefits = [
    {
      icon: <Brain className="h-6 w-6 text-primary" />,
      title: "AI-Powered Intelligence",
      description: "Advanced machine learning algorithms understand your documents' content and context."
    },
    {
      icon: <Zap className="h-6 w-6 text-primary" />,
      title: "Lightning Fast",
      description: "Get instant search results and responses powered by optimized vector databases."
    },
    {
      icon: <Shield className="h-6 w-6 text-primary" />,
      title: "Secure & Private",
      description: "Your documents and data are protected with enterprise-grade security measures."
    },
    {
      icon: <Users className="h-6 w-6 text-primary" />,
      title: "User-Friendly",
      description: "Intuitive interface designed for researchers, students, and professionals."
    }
  ];

  return (
    <div className="min-h-screen bg-bg">
      {/* Premium Header */}
      <header className="sticky top-0 z-50 border-b border-border-subtle/50 glass-effect">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-primary to-accent-primary/70 text-text-on-accent shadow-lg shadow-accent-primary/30 group-hover:shadow-accent-primary/50 transition-all duration-300 group-hover:scale-105">
              <Sparkles className="h-5 w-5" />
              <div className="absolute inset-0 rounded-2xl bg-accent-primary/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
            <span className="text-xl font-bold gradient-text-primary">RAG Retrieval</span>
          </div>
          <div className="flex items-center gap-3">
            <SignInButton mode="modal">
              <Button variant="ghost" className="rounded-xl hover:bg-bg-elevated/50 text-text-secondary hover:text-text-primary transition-all duration-300">
                Sign In
              </Button>
            </SignInButton>
            <SignUpButton mode="modal">
              <Button className="btn-premium bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent rounded-xl shadow-lg shadow-accent-primary/30 hover:shadow-accent-primary/50">
                Get Started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </SignUpButton>
          </div>
        </div>
      </header>

      {/* Premium Hero Section */}
      <section className="relative py-24 md:py-32 px-4 overflow-hidden">
        {/* Gradient Background Effects */}
        <div className="absolute inset-0 bg-gradient-to-br from-accent-primary/10 via-transparent to-accent-secondary/10" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-accent-primary/20 rounded-full blur-3xl opacity-20" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent-secondary/20 rounded-full blur-3xl opacity-20" />
        
        <div className="container mx-auto text-center max-w-5xl relative z-10 animate-fade-in">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent-primary/20 border border-accent-primary/30 text-accent-primary mb-6 animate-scale-in">
            <Sparkles className="h-4 w-4" />
            <span className="text-sm font-semibold">AI-Powered Intelligence</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight animate-slide-up">
            <span className="gradient-text">Your Documents,</span>
            <br />
            <span className="text-text-primary">Supercharged with AI</span>
          </h1>
          
          <p className="text-xl md:text-2xl text-text-secondary mb-10 leading-relaxed max-w-3xl mx-auto animate-slide-up" style={{ animationDelay: "100ms" }}>
            Transform how you interact with documents. Search, analyze, and get intelligent insights from your PDF collection using advanced RAG technology.
          </p>
          
          <div className="flex items-center justify-center gap-4 flex-wrap animate-slide-up" style={{ animationDelay: "200ms" }}>
            <SignUpButton mode="modal">
              <Button size="lg" className="btn-premium text-lg px-10 py-6 bg-gradient-to-r from-accent-primary to-accent-primary/80 hover:from-accent-primary/90 hover:to-accent-primary/70 text-text-on-accent rounded-xl shadow-lg shadow-accent-primary/40 hover:shadow-accent-primary/60 hover:scale-105">
                Start Free Today
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </SignUpButton>
            <SignInButton mode="modal">
              <Button variant="outline" size="lg" className="text-lg px-10 py-6 rounded-xl border-2 border-border-subtle/50 hover:border-accent-primary/50 bg-transparent hover:bg-bg-elevated/50 text-text-primary transition-all duration-300">
                Sign In
              </Button>
            </SignInButton>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-8 mt-16 max-w-3xl mx-auto animate-fade-in" style={{ animationDelay: "300ms" }}>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold gradient-text-primary mb-2">100+</div>
              <div className="text-sm text-text-muted">Documents Processed</div>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold gradient-text-primary mb-2">AI</div>
              <div className="text-sm text-text-muted">Powered Search</div>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold gradient-text-primary mb-2">∞</div>
              <div className="text-sm text-text-muted">Insights Unlocked</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section - Premium Cards */}
      <section className="section-spacing relative">
        <div className="container mx-auto">
          <div className="text-center mb-16 animate-fade-in">
            <h2 className="text-4xl md:text-5xl font-bold mb-4 text-text-primary">
              Powerful Features for <span className="gradient-text">Document Management</span>
            </h2>
            <p className="text-lg text-text-secondary max-w-2xl mx-auto">
              Everything you need to unlock the full potential of your document collection
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card 
                key={index} 
                className="premium-card-hover group border-accent-primary/10 hover:border-accent-primary/30 animate-scale-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <CardContent className="p-8">
                  <div className="mb-6">
                    <div className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-accent-primary/20 to-accent-secondary/20 text-accent-primary group-hover:from-accent-primary/30 group-hover:to-accent-secondary/30 transition-all duration-300 group-hover:scale-110">
                      {feature.icon}
                    </div>
                  </div>
                  <h3 className="text-xl font-bold text-text-primary mb-3">{feature.title}</h3>
                  <p className="text-text-secondary leading-relaxed">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section - Premium Layout */}
      <section className="section-spacing bg-bg-elevated/30">
        <div className="container mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="animate-slide-up">
              <h2 className="text-4xl md:text-5xl font-bold mb-6 text-text-primary">
                Why Choose <span className="gradient-text">RAG Retrieval?</span>
              </h2>
              <p className="text-lg text-text-secondary mb-10 leading-relaxed">
                Built with cutting-edge AI technology to provide the most intelligent and efficient document management experience.
              </p>
              <div className="space-y-5">
                {benefits.map((benefit, index) => (
                  <div 
                    key={index} 
                    className="flex items-start gap-4 p-4 rounded-xl bg-bg-elevated/50 border border-border-subtle/30 hover:border-accent-primary/30 transition-all duration-300 hover-lift animate-fade-in"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="p-3 rounded-xl bg-accent-primary/20">
                      {benefit.icon}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-text-primary mb-2">{benefit.title}</h3>
                      <p className="text-text-secondary">{benefit.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative animate-scale-in" style={{ animationDelay: "200ms" }}>
              <div className="absolute inset-0 bg-gradient-to-br from-accent-primary/20 to-accent-secondary/20 rounded-3xl blur-2xl" />
              <Card className="relative premium-card border-accent-primary/20 shadow-2xl">
                <CardContent className="p-10">
                  <h3 className="text-2xl font-bold text-text-primary mb-8 flex items-center gap-2">
                    <CheckCircle className="h-6 w-6 text-accent-glow" />
                    What You Get
                  </h3>
                  <div className="space-y-5">
                    {[
                      { icon: <FileText className="h-5 w-5" />, text: "Upload PDF Documents", color: "accent-primary" },
                      { icon: <Brain className="h-5 w-5" />, text: "AI-Powered Search & Analysis", color: "accent-secondary" },
                      { icon: <MessageSquare className="h-5 w-5" />, text: "Intelligent Q&A System", color: "accent-glow" },
                      { icon: <Heart className="h-5 w-5" />, text: "Personal History & Favorites", color: "warning" },
                      { icon: <Lock className="h-5 w-5" />, text: "Secure Cloud Storage", color: "success" }
                    ].map((item, idx) => (
                      <div 
                        key={idx} 
                        className="flex items-center gap-4 p-4 rounded-xl bg-bg-elevated/50 border border-border-subtle/30 group hover:border-accent-primary/30 transition-all duration-300"
                      >
                        <div className={`p-2 rounded-lg bg-${item.color}/20 text-${item.color} group-hover:scale-110 transition-transform duration-300`}>
                          {item.icon}
                  </div>
                        <span className="text-lg font-medium text-text-primary">{item.text}</span>
                        <CheckCircle className="h-5 w-5 text-accent-glow ml-auto" />
                  </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section - Premium Gradient */}
      <section className="relative section-spacing overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-accent-primary via-accent-primary/80 to-accent-secondary" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS1vcGFjaXR5PSIwLjA1IiBzdHJva2Utd2lkdGg9IjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=')] opacity-20" />
        
        <div className="container mx-auto text-center relative z-10 animate-fade-in">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-white mb-6">
            <TrendingUp className="h-4 w-4" />
            <span className="text-sm font-semibold">Limited Time Offer</span>
          </div>
          
          <h2 className="text-4xl md:text-5xl font-bold mb-6 text-white">
            Ready to Transform Your Document Workflow?
          </h2>
          <p className="text-xl mb-10 text-white/90 max-w-2xl mx-auto leading-relaxed">
            Join thousands of researchers, students, and professionals who are already using RAG Retrieval to unlock insights from their documents.
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <SignUpButton mode="modal">
              <Button size="lg" className="text-lg px-10 py-6 bg-white hover:bg-white/90 text-accent-primary rounded-xl shadow-2xl hover:shadow-white/20 hover:scale-105 transition-all duration-300">
                Get Started Free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </SignUpButton>
            <SignInButton mode="modal">
              <Button size="lg" variant="outline" className="text-lg px-10 py-6 border-2 border-white/30 hover:border-white/50 bg-white/10 hover:bg-white/20 text-white rounded-xl backdrop-blur-sm transition-all duration-300">
                Sign In
              </Button>
            </SignInButton>
          </div>
        </div>
      </section>

      {/* Premium Footer */}
      <footer className="py-16 px-4 border-t border-border-subtle/50 bg-bg-elevated/30">
        <div className="container mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-primary to-accent-primary/70 shadow-lg shadow-accent-primary/30">
                  <Sparkles className="h-5 w-5 text-text-on-accent" />
                </div>
                <span className="text-xl font-bold gradient-text-primary">RAG Retrieval</span>
              </div>
              <p className="text-text-secondary">
                AI-powered document intelligence platform for the modern era.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-text-muted mb-4">Product</h4>
              <ul className="space-y-2">
                <li><a href="#features" className="text-text-secondary hover:text-accent-primary transition-colors duration-300">Features</a></li>
                <li><a href="#benefits" className="text-text-secondary hover:text-accent-primary transition-colors duration-300">Benefits</a></li>
                <li><a href="#pricing" className="text-text-secondary hover:text-accent-primary transition-colors duration-300">Pricing</a></li>
              </ul>
            </div>

            {/* Social */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider text-text-muted mb-4">Connect</h4>
              <p className="text-text-secondary mb-4">
                Stay updated with the latest features and updates.
              </p>
              <div className="flex gap-3">
                <Button variant="outline" size="icon" className="rounded-xl border-border-subtle/50 hover:border-accent-primary/50 hover:bg-bg-elevated/50 transition-all duration-300">
                  <Users className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="border-t border-border-subtle/50 pt-8 text-center">
            <p className="text-text-muted text-sm">
              © 2025 RAG Retrieval. All rights reserved. Built with ❤️ using AI.
          </p>
          </div>
        </div>
      </footer>
    </div>
  );
}