/**
 * Single source of truth for all site content.
 * Edit this file to update your CV — no markup changes needed.
 */

export type IconName =
  | "code"
  | "cloud"
  | "network"
  | "shield"
  | "database"
  | "server"
  | "terminal"
  | "support"
  | "layers"
  | "sparkles"
  | "landmark"
  | "globe"
  | "cube";

export interface Skill {
  title: string;
  icon: IconName;
  description: string;
  tags: string[];
}

export interface ContactLink {
  label: string;
  href: string;
  icon: "mail" | "linkedin" | "github";
}

export interface Profile {
  name: string;
  title: string;
  tagline: string;
  location: string;
  photo: { src: string; alt: string };
  summary: string[];
  skills: Skill[];
  contact: {
    heading: string;
    blurb: string;
    email: string;
    links: ContactLink[];
  };
}

export const profile: Profile = {
  name: "Taylor Rugis",
  title: "Senior Software Developer & Solutions Architect",
  tagline:
    "15+ years designing and building government registry platforms used across four continents — from secure backends to dynamic UIs, now powered by agentic AI.",
  location: "Brisbane, Australia",
  photo: { src: "/avatar.jpg", alt: "Taylor Rugis" },

  summary: [
    "I started programming as a kid in the 90's — Q Basic first, then HTML and JavaScript — while my father programmed the cyclotron at Michigan State University. I spent my youth building websites and modding video games, and turned that passion into a career after earning a BSc in Computer Science from the University of Auckland.",
    "At Datacom I delivered high-profile projects including the self-service portal for New Zealand's first 3G network and the first digital kiosks at Auckland International Airport. For the last 15 years I've been with Foster Moore International, designing and building the Catalyst and Verne registry products for governments worldwide — training teams, engaging directly with clients, and helping open new offices in the USA and Australia. Today I'm integrating AI into those platforms to streamline public registration and staff review.",
  ],

  skills: [
    {
      title: "Backend Engineering",
      icon: "server",
      description:
        "Secure, robust server-side systems — from enterprise Java registry platforms to .NET banking integrations.",
      tags: ["Java", "Spring", "Maven", "Node.js", "C# / .NET", "PHP"],
    },
    {
      title: "Frontend Development",
      icon: "code",
      description:
        "Dynamic, responsive user interfaces built with modern frameworks and solid web fundamentals.",
      tags: ["React", "Vue.js", "Nuxt.js", "TypeScript", "JavaScript", "HTML5", "CSS"],
    },
    {
      title: "Databases & APIs",
      icon: "database",
      description:
        "Data modelling across relational and document databases, exposed through clean, well-designed APIs.",
      tags: ["PostgreSQL", "MySQL", "MongoDB", "GraphQL"],
    },
    {
      title: "Solutions Architecture",
      icon: "layers",
      description:
        "Designing whole products end to end — backend security and data management up to the user experience.",
      tags: ["System Design", "Security", "Integration", "Scalability"],
    },
    {
      title: "Agentic AI Development",
      icon: "sparkles",
      description:
        "Building AI-assisted workflows that guide end users through registration and speed up back-office review.",
      tags: ["Agentic AI", "Claude Code", "LLM Integration", "Automation"],
    },
    {
      title: "Government Registry Systems",
      icon: "landmark",
      description:
        "Deep domain expertise in the registry products that power company and licensing services for governments.",
      tags: ["Company Registration", "Beneficial Ownership", "PPSR", "Occupational Licensing"],
    },
    {
      title: "Client Engagement & Training",
      icon: "globe",
      description:
        "Working on-site with government clients worldwide, training new teams and kick-starting new offices.",
      tags: ["Australia", "New Zealand", "Canada", "USA", "Malaysia", "Cambodia"],
    },
    {
      title: "Graphics & Interactive",
      icon: "cube",
      description:
        "A lifelong passion for graphics — custom OpenGL shaders, my own game engine and rich interactive experiences.",
      tags: ["OpenGL", "GLSL Shaders", "WebGL", "Game Engines", "Kiosks"],
    },
  ],

  contact: {
    heading: "Let's work together",
    blurb:
      "Need a seasoned developer or architect for your next project? Get in touch — I'd love to hear what you're building.",
    email: "taylorrugis@gmail.com",
    links: [
      { label: "Email", href: "mailto:taylorrugis@gmail.com", icon: "mail" },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/taylor-rugis-2082ab36/",
        icon: "linkedin",
      },
      { label: "GitHub", href: "https://github.com/taylorrugis", icon: "github" },
    ],
  },
};
