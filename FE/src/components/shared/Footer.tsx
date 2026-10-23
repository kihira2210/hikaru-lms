import { Input } from "../ui/input";
import { Button } from "../ui/button";
import Logo from "../../assets/Footer-logo.png";

export default function Footer() {
  return (
    <footer className="bg-[#252641] py-16">
      <div className="max-w-[1920px] mx-auto px-[132px]">
        {/* Logo and Newsletter Section */}
        <div className="flex flex-col items-center mb-12">
          {/* Logo */}
          <div className="mb-8">
            <img alt="Logo" className="w-full h-full object-cover" src={Logo} />
          </div>

          {/* Newsletter */}
          <div className="text-center mb-8">
            <h3 className="font-['Poppins',sans-serif] text-[26px] text-[#b2b3cf] tracking-[1.04px] mb-6">
              Subscribe to get our Newsletter
            </h3>
            <div className="flex items-center gap-4 justify-center">
              <Input
                placeholder="Your Email"
                className="h-[60px] w-[400px] rounded-[80px] bg-transparent border-[#83839a] text-white placeholder:text-[#83839a] font-['Poppins',sans-serif] text-[20px]"
              />
              <Button className="h-[60px] w-[179px] rounded-[60px] bg-[#49bbbd] hover:bg-[#3a9a9c] font-['Poppins',sans-serif] text-[22px] text-white">
                Subscribe
              </Button>
            </div>
          </div>
        </div>

        {/* Footer Links */}
        <div className="flex items-center justify-center gap-8 mb-8">
          <button className="font-['Poppins',sans-serif] text-[22px] text-[#b2b3cf] tracking-[0.88px] hover:text-white transition-colors">
            Careers
          </button>
          <span className="text-[#626381]">|</span>
          <button className="font-['Poppins',sans-serif] text-[22px] text-[#b2b3cf] tracking-[0.88px] hover:text-white transition-colors">
            Privacy Policy
          </button>
          <span className="text-[#626381]">|</span>
          <button className="font-['Poppins',sans-serif] text-[22px] text-[#b2b3cf] tracking-[0.88px] hover:text-white transition-colors">
            Terms & Conditions
          </button>
        </div>

      </div>
    </footer>
  );
}
