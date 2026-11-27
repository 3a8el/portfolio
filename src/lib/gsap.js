import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

if (!CustomEase.get("hop")) {
  CustomEase.create("hop", "0.9, 0, 0.1, 1");
}

export { gsap, ScrollTrigger, SplitText, CustomEase };
