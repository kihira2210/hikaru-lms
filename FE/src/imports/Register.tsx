import svgPaths from "./svg-df9wio60k6";

function Group3() {
  return (
    <div className="absolute contents left-[149px] top-[180px]">
      <div className="absolute bg-[rgba(73,187,189,0.6)] h-[59px] left-[149px] rounded-[33px] top-[180px] w-[329px]" />
      <p className="absolute font-['Poppins:Medium',sans-serif] leading-[normal] left-[221px] not-italic text-[16px] text-nowrap text-white top-[198px] whitespace-pre">Login</p>
      <div className="absolute h-[40px] left-[320px] top-[190px] w-[146px]">
        <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 146 40">
          <path d={svgPaths.pf9a7600} fill="var(--fill-0, #49BBBD)" id="Rectangle 79" />
        </svg>
      </div>
      <p className="absolute font-['Poppins:Medium',sans-serif] leading-[normal] left-[360px] not-italic text-[16px] text-nowrap text-white top-[198px] whitespace-pre">Register</p>
    </div>
  );
}

function Group4() {
  return (
    <div className="absolute contents left-[128px] top-[94px]">
      <Group3 />
      <p className="absolute font-['Poppins:Regular',sans-serif] leading-[normal] left-[128px] not-italic text-[40px] text-black text-nowrap top-[94px] whitespace-pre">Welcome to Hikaru!</p>
    </div>
  );
}

function Group5() {
  return (
    <div className="absolute contents left-[96px] top-[492px]">
      <div className="absolute bg-white h-[54px] left-[96px] rounded-[40px] top-[528px] w-[435px]">
        <div aria-hidden="true" className="absolute border border-[#49bbbd] border-solid inset-0 pointer-events-none rounded-[40px]" />
      </div>
      <p className="absolute font-['Poppins:Regular',sans-serif] leading-[normal] left-[96px] not-italic text-[16px] text-black text-nowrap top-[492px] whitespace-pre">User name</p>
      <p className="absolute font-['Poppins:Light',sans-serif] leading-[normal] left-[127px] not-italic text-[#acacac] text-[15px] text-nowrap top-[543px] whitespace-pre">Enter your User name</p>
    </div>
  );
}

function Group9() {
  return (
    <div className="absolute contents left-[96px] top-[372px]">
      <div className="absolute bg-white h-[54px] left-[96px] rounded-[40px] top-[408px] w-[435px]">
        <div aria-hidden="true" className="absolute border border-[#49bbbd] border-solid inset-0 pointer-events-none rounded-[40px]" />
      </div>
      <p className="absolute font-['Poppins:Regular',sans-serif] leading-[normal] left-[96px] not-italic text-[16px] text-black text-nowrap top-[372px] whitespace-pre">Email Address</p>
      <p className="absolute font-['Poppins:Light',sans-serif] leading-[normal] left-[127px] not-italic text-[#acacac] text-[15px] text-nowrap top-[423px] whitespace-pre">Enter your Email Address</p>
    </div>
  );
}

function Group6() {
  return (
    <div className="absolute contents left-[96px] top-[612px]">
      <div className="absolute bg-white h-[54px] left-[96px] rounded-[40px] top-[648px] w-[435px]">
        <div aria-hidden="true" className="absolute border border-[#49bbbd] border-solid inset-0 pointer-events-none rounded-[40px]" />
      </div>
      <p className="absolute font-['Poppins:Regular',sans-serif] leading-[normal] left-[96px] not-italic text-[16px] text-black text-nowrap top-[612px] whitespace-pre">Password</p>
      <p className="absolute font-['Poppins:Light',sans-serif] leading-[normal] left-[127px] not-italic text-[#acacac] text-[15px] text-nowrap top-[663px] whitespace-pre">Enter your Password</p>
    </div>
  );
}

function Group() {
  return (
    <div className="absolute bottom-[6.83%] left-0 right-0 top-[6.83%]" data-name="Group">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 18 16">
        <g id="Group">
          <path d={svgPaths.p2325fb00} fill="var(--fill-0, black)" id="Vector" />
          <path d={svgPaths.p25d2bd00} fill="var(--fill-0, black)" id="Vector_2" />
          <path d={svgPaths.p242d0a00} fill="var(--fill-0, black)" id="Vector_3" />
        </g>
      </svg>
    </div>
  );
}

function Group1() {
  return (
    <div className="absolute bottom-[6.83%] contents left-0 right-0 top-[6.83%]" data-name="Group">
      <Group />
    </div>
  );
}

function Group2() {
  return (
    <div className="absolute bottom-[6.83%] contents left-0 right-0 top-[6.83%]" data-name="Group">
      <Group1 />
    </div>
  );
}

function Invisible() {
  return (
    <div className="absolute left-[485px] overflow-clip size-[18px] top-[666px]" data-name="invisible 1">
      <Group2 />
    </div>
  );
}

function Group7() {
  return (
    <div className="absolute contents left-[96px] top-[612px]">
      <Group6 />
      <Invisible />
    </div>
  );
}

function Group8() {
  return (
    <div className="absolute contents left-[299px] top-[757px]">
      <div className="absolute bg-[#49bbbd] h-[49px] left-[299px] rounded-[36px] top-[757px] w-[232px]" />
      <p className="absolute font-['Poppins:Regular',sans-serif] leading-[normal] left-[393px] not-italic text-[16px] text-nowrap text-white top-[770px] whitespace-pre">Register</p>
    </div>
  );
}

function Group10() {
  return (
    <div className="absolute contents left-[96px] top-[94px]">
      <Group4 />
      <Group5 />
      <Group9 />
      <Group7 />
      <p className="absolute font-['Poppins:Regular',sans-serif] h-[49px] leading-[normal] left-[96px] not-italic text-[#5b5b5b] text-[20px] top-[291px] w-[454px]">Join now and ignite your learning journey! 🌟</p>
      <Group8 />
    </div>
  );
}

export default function Register() {
  return (
    <div className="bg-[#fffefc] relative size-full" data-name="Register">
      <Group10 />
    </div>
  );
}