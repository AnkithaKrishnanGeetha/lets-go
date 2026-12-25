// All wording of the landing page (REQ-1.1) in one place, so a test can check it.
export const landingTexts = {
  brand: "Let's Go?",
  umbrellaLine: "Your always-on travel companion",
  headline: "Plans change. Your day doesn't have to.",
  howItWorks: "How it works",
  stepLabel: "Step",
  steps: [
    {
      title: "Add your trip",
      description: "Paste your plan or fill in a short form.",
    },
    {
      title: "Follow your day",
      description: "Your plan and the hourly weather in one place.",
    },
    {
      title: "Plans change?",
      description: "Get your Plan B in under a minute.",
    },
  ],
  startButton: "Start a trip",
  privacyNote:
    "No account needed. Your trip is deleted at the latest 3 months after it ends.",
  privacyLink: "Privacy",
  // Footer link to the owner's system dashboard (REQ-5.2); the page itself asks for the owner key.
  systemLink: "System",
  noscript: "Please enable JavaScript to use Let's Go?",
} as const;
