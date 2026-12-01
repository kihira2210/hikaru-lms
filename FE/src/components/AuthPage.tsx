import { useState } from "react";
import svgPaths from "../imports/svg-ff7wck5ljk";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Checkbox } from "./ui/checkbox";
import { Eye } from "lucide-react";
import { identityApi, HikaruUser } from "../services/apiClient";
import { isPlatformAdmin } from "../services/permissions";

interface AuthPageProps {
  onSignIn: (role: "admin" | "user", user?: HikaruUser) => void;
}

export default function AuthPage({ onSignIn }: AuthPageProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    email: "",
    username: "",
    password: "",
    rememberMe: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (isLogin) {
        const identifier = formData.username.trim() || formData.email.trim();
        if (!identifier || !formData.password) {
          setError("Please enter your username/email and password.");
          setIsSubmitting(false);
          return;
        }

        const { user } = await identityApi.login(identifier, formData.password);
        // Only platform administrators use the Admin workspace; everyone else shares the User workspace
        const mappedRole = user.isSystemAdmin || isPlatformAdmin(user.role) ? "admin" : "user";

        onSignIn(mappedRole, user);
      } else {
        if (
          !formData.email.trim() ||
          !formData.username.trim() ||
          !formData.password
        ) {
          setError("Please fill in Email, Username, and Password.");
          setIsSubmitting(false);
          return;
        }

        const { user } = await identityApi.register({
          email: formData.email.trim(),
          username: formData.username.trim(),
          password: formData.password,
          fullName: formData.username.trim(),
        });

        onSignIn("user", user);
      }
    } catch (err: any) {
      setError(err.message || "Invalid username/email or password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#fffefc] min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-[627px]">
        {/* Welcome Title */}
        <h1 className="font-['Poppins',sans-serif] text-[40px] text-black mb-8 w-full flex justify-center">
          Welcome to Hikaru!
        </h1>

        {/* Login/Register Toggle */}
        <div className="w-full flex justify-center mb-8">
          <div className="relative bg-[rgba(73,187,189,0.6)] h-[59px] rounded-[33px] px-8 flex items-center gap-4">
            <div
              className="absolute h-[40px] w-[120px] rounded-[25px] transition-all duration-300"
              style={{
                left: isLogin ? "12px" : "calc(12px + 120px)",
                top: "10px",
              }}
            >
              <svg
                className="block size-full"
                fill="#49BBBD"
                viewBox="0 0 146 40"
                preserveAspectRatio="none"
              >
                <path d={svgPaths.pf9a7600} />
              </svg>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError(null);
              }}
              data-testid="auth-tab-login"
              className={`relative z-10 font-['Poppins'] text-[16px] text-white px-8 ${
                isLogin ? "cursor-default" : "cursor-pointer"
              }`}
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError(null);
              }}
              data-testid="auth-tab-register"
              className={`relative z-10 font-['Poppins'] text-[16px] text-white px-6 ${
                !isLogin ? "cursor-default" : "cursor-pointer"
              }`}
            >
              Register
            </button>
          </div>
        </div>

        {/* Subtitle */}
        <p className="font-['Poppins',sans-serif] text-[20px] text-[#5b5b5b] mb-12 flex justify-center">
          Join now and ignite your learning journey!
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-8">
          {error && (
            <div className="text-red-600 text-center font-['Poppins',sans-serif] text-[14px]">
              {error}
            </div>
          )}

          {!isLogin && (
            <div>
              <label className="font-['Poppins',sans-serif] text-[16px] text-black block mb-2">
                Email Address
              </label>
              <Input
                type="email"
                placeholder="Enter your Email Address"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="h-[54px] rounded-[40px] border-[#49bbbd] font-['Poppins',sans-serif] text-[15px] placeholder:text-[#acacac]"
              />
            </div>
          )}

          <div>
            <label className="font-['Poppins',sans-serif] text-[16px] text-black block mb-2">
              {isLogin ? "Email or Username" : "Username"}
            </label>
            <Input
              type="text"
              placeholder={isLogin ? "Enter your email or username" : "Enter your username"}
              value={formData.username}
              onChange={(e) =>
                setFormData({ ...formData, username: e.target.value })
              }
              className="h-[54px] rounded-[40px] border-[#49bbbd] font-['Poppins',sans-serif] text-[15px] placeholder:text-[#acacac]"
            />
          </div>

          <div>
            <label className="font-['Poppins',sans-serif] text-[16px] text-black block mb-2">
              Password
            </label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your Password"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                className="h-[54px] rounded-[40px] border-[#49bbbd] font-['Poppins',sans-serif] text-[15px] placeholder:text-[#acacac] pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2"
              >
                {showPassword ? (
                  <Eye className="size-[18px] text-black" />
                ) : (
                  <div className="size-[18px]">
                    <svg
                      className="block size-full"
                      fill="none"
                      preserveAspectRatio="none"
                      viewBox="0 0 18 16"
                    >
                      <path d={svgPaths.p2325fb00} fill="black" />
                      <path d={svgPaths.p25d2bd00} fill="black" />
                      <path d={svgPaths.p242d0a00} fill="black" />
                    </svg>
                  </div>
                )}
              </button>
            </div>
          </div>

          {isLogin && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember"
                  checked={formData.rememberMe}
                  onCheckedChange={(checked: boolean | "indeterminate") =>
                    setFormData({ ...formData, rememberMe: Boolean(checked) })
                  }
                />
                <label
                  htmlFor="remember"
                  className="font-['Poppins',sans-serif] text-[12px] text-black cursor-pointer"
                >
                  Remember me
                </label>
              </div>
              <button
                type="button"
                className="font-['Poppins',sans-serif] text-[12px] text-black hover:underline"
              >
                Forgot Password ?
              </button>
            </div>
          )}

          <div className="flex justify-center pt-4">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#49bbbd] hover:bg-[#3a9a9c] h-[49px] w-[232px] rounded-[36px] font-['Poppins',sans-serif] text-[16px] text-white cursor-pointer"
            >
              {isSubmitting
                ? "Processing..."
                : isLogin
                ? "Login"
                : "Register"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}