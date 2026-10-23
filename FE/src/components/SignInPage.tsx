import { useState } from "react";
import svgPaths from "../imports/svg-ytjeqgev2s";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { identityApi } from "../services/apiClient";

interface SignInPageProps {
  onSignIn: (role: "admin" | "user") => void;
}

export default function SignInPage({ onSignIn }: SignInPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (selectedTab: "admin" | "user") => {
    if (!email.trim() || !password) {
      setErrorMessage("Please enter both email/username and password.");
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const { user } = await identityApi.login(email.trim(), password);

      if (
        selectedTab === "admin" ||
        user.isSystemAdmin ||
        user.role === "SYS_ADMIN" ||
        user.role === "ORG_ADMIN"
      ) {
        onSignIn("admin");
      } else {
        onSignIn("user");
      }
    } catch (error: any) {
      setErrorMessage(
        error.message || "Sign in failed. Please check your credentials."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-white overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-[#9DCCFF] opacity-20" />

      {/* Logo */}
      <div className="absolute left-[120px] top-[32px] flex items-center gap-4">
        <div className="size-[83px] relative">
          <div className="absolute inset-[2.994%]">
            <svg
              className="block size-full"
              fill="none"
              preserveAspectRatio="none"
              viewBox="0 0 79 79"
            >
              <path d={svgPaths.pde64000} stroke="#49BBBD" strokeWidth="2" />
            </svg>
          </div>
        </div>
        <p className="">Hikaru</p>
      </div>

      {/* Main Content */}
      <div className="relative flex items-center justify-center min-h-screen px-4">
        <div className="w-full max-w-md bg-white rounded-[20px] shadow-[0px_18.83px_47.08px_0px_rgba(47,50,125,0.1)] p-12">
          <h1 className="font-['Poppins',sans-serif] text-[44px] text-[#2f327d] mb-8 text-center">
            Welcome Back
          </h1>
          <p className="font-['Poppins',sans-serif] text-[18px] text-[#696984] mb-8 text-center">
            Sign in to access your learning platform
          </p>

          {errorMessage && (
            <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm text-center">
              {errorMessage}
            </div>
          )}

          <Tabs
            defaultValue="user"
            className="w-full"
            onValueChange={() => setErrorMessage(null)}
          >
            <TabsList className="grid w-full grid-cols-2 mb-8">
              <TabsTrigger value="user">User</TabsTrigger>
              <TabsTrigger value="admin">Admin</TabsTrigger>
            </TabsList>
            <TabsContent value="user">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmit("user");
                }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <Label htmlFor="user-email">Email or Username</Label>
                  <Input
                    id="user-email"
                    type="text"
                    placeholder="lina or your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-[60px] rounded-[80px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="user-password">Password</Label>
                  <Input
                    id="user-password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-[60px] rounded-[80px]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-[60px] rounded-[80px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                >
                  {isLoading ? "Signing In..." : "Sign In as User"}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="admin">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmit("admin");
                }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <Label htmlFor="admin-email">Admin Email or Username</Label>
                  <Input
                    id="admin-email"
                    type="text"
                    placeholder="sysadmin or admin@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-[60px] rounded-[80px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-password">Password</Label>
                  <Input
                    id="admin-password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-[60px] rounded-[80px]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-[60px] rounded-[80px] bg-[#49bbbd] hover:bg-[#3a9a9c]"
                >
                  {isLoading ? "Signing In..." : "Sign In as Admin"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-8 left-0 right-0 text-center">
        <p className="font-['Poppins',sans-serif] text-[#b2b3cf] text-[18px]">
          © 2026 Hikaru Learning Platform.
        </p>
      </div>
    </div>
  );
}