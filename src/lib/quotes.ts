const QUOTES = [
  "The expert in anything was once a beginner.",
  "Small daily improvements lead to stunning results.",
  "You don't have to be great to start, but you have to start to be great.",
  "Every hour you study now is an hour invested in your future.",
  "Mistakes are proof that you are trying.",
  "It always seems impossible until it's done. — Nelson Mandela",
  "The only way to do great work is to love what you do. — Steve Jobs",
  "Believe you can and you're halfway there. — Theodore Roosevelt",
  "Success is the sum of small efforts repeated day in and day out.",
  "Don't watch the clock; do what it does. Keep going. — Sam Levenson",
  "A little progress each day adds up to big results.",
  "You are braver than you believe, stronger than you seem, and smarter than you think.",
  "The secret of getting ahead is getting started. — Mark Twain",
  "Difficult roads often lead to beautiful destinations.",
  "Your GCSEs are a marathon, not a sprint. Pace yourself and keep moving.",
  "Focus on progress, not perfection.",
  "The more you practise, the luckier you get.",
  "Education is the most powerful weapon you can use to change the world. — Nelson Mandela",
  "It does not matter how slowly you go, as long as you do not stop. — Confucius",
  "One study session at a time. That's all it takes.",
  "Hard work beats talent when talent doesn't work hard.",
  "Your future self will thank you for the effort you put in today.",
  "Studying is not about having time. It's about making time.",
  "You've already survived every difficult day so far. Keep going.",
  "Be proud of how far you've come and have faith in how far you can go.",
  "Great things never come from comfort zones.",
  "The best time to start was yesterday. The next best time is now.",
  "A year from now, you'll wish you had started today.",
  "Revision is just reminding your brain how brilliant it already is.",
  "You've got this. One topic, one page, one question at a time.",
];

export function getQuoteOfTheDay(): string {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) /
      86400000
  );
  return QUOTES[dayOfYear % QUOTES.length];
}
