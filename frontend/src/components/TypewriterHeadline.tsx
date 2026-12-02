import { useTypewriter } from "@/hooks/useTypewriter";
import clsx from "clsx";

interface TypewriterHeadlineProps {
  /**
   * Sentences to cycle through
   * @default ["Send thousands of payments instantly", "Reconcile automatically", "Generate audit-ready reports"]
   */
  sentences?: string[];

  /**
   * Speed of typing in milliseconds per character
   * @default 50
   */
  typingSpeed?: number;

  /**
   * Duration to pause after each sentence in milliseconds
   * @default 2000
   */
  pauseDuration?: number;

  /**
   * Speed of erasing in milliseconds per character
   * @default 30
   */
  erasingSpeed?: number;

  /**
   * Delay before starting next sentence in milliseconds
   * @default 500
   */
  loopDelay?: number;

  /**
   * CSS classes for the container
   */
  containerClassName?: string;

  /**
   * CSS classes for the text element
   */
  textClassName?: string;

  /**
   * CSS classes for the cursor
   */
  cursorClassName?: string;

  /**
   * Show sentence counter below headline
   * @default false
   */
  showCounter?: boolean;
}

/**
 * Typewriter Headline Component
 * Displays cycling sentences with a typewriter effect and blinking cursor.
 *
 * Perfect for hero sections, dashboards, and landing pages.
 * Uses React hooks for state management and Tailwind CSS for styling.
 *
 * @example
 * <TypewriterHeadline
 *   sentences={[
 *     "Send thousands of payments instantly",
 *     "reconcile automatically",
 *     "generate audit-ready reports"
 *   ]}
 *   textClassName="text-4xl font-bold text-blue-600"
 * />
 */
export default function TypewriterHeadline({
  sentences = [
    "Send thousands of payments instantly",
    "Reconcile automatically",
    "Generate audit-ready reports",
  ],
  typingSpeed = 50,
  pauseDuration = 2000,
  erasingSpeed = 30,
  loopDelay = 500,
  containerClassName,
  textClassName = "text-4xl md:text-5xl font-bold text-gray-900 dark:text-white",
  cursorClassName = "bg-blue-600 dark:bg-blue-400",
  showCounter = false,
}: TypewriterHeadlineProps) {
  const { displayText, isCursorVisible, currentSentenceIndex } = useTypewriter({
    sentences,
    typingSpeed,
    pauseDuration,
    erasingSpeed,
    loopDelay,
  });

  // Cycle through different animations for visual variety
  const getAnimationClasses = () => {
    // Rotate animations: typewriter → slideIn → fadeIn → repeat
    const animationCycle = ["typewriter", "slideIn", "fadeIn"] as const;
    const currentAnimation =
      animationCycle[currentSentenceIndex % animationCycle.length];

    switch (currentAnimation) {
      case "slideIn":
        // Slides up from bottom with a subtle bounce
        return "animate-in slide-in-from-bottom-4 duration-500 ease-out";
      case "fadeIn":
        // Fades in with a subtle scale-up for emphasis
        return "animate-in fade-in zoom-in-95 duration-400 ease-out";
      case "typewriter":
      default:
        return "";
    }
  };

  return (
    <div className={clsx("relative min-h-[120px]", containerClassName)}>
      {/* Main text container */}
      <div className="relative">
        <h1
          className={clsx(
            textClassName,
            "transition-all duration-300",
            getAnimationClasses(),
          )}
        >
          {displayText}
          {/* Blinking cursor */}
          <span
            className={clsx(
              "inline-block w-1 h-[1.2em] ml-1 align-text-bottom",
              "transition-opacity duration-100",
              cursorClassName,
              isCursorVisible ? "opacity-100" : "opacity-0",
            )}
            aria-hidden="true"
          />
        </h1>
      </div>

      {/* Optional sentence counter */}
      {showCounter && (
        <div className="mt-4 text-sm text-gray-500 dark:text-gray-400">
          <span className="inline-block px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800">
            {currentSentenceIndex + 1} of {sentences.length}
          </span>
        </div>
      )}

      {/* Accessibility: Hidden live region for screen readers */}
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {displayText}
      </div>
    </div>
  );
}
