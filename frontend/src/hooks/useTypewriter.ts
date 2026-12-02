import { useState, useEffect, useCallback } from "react";

interface UseTypewriterConfig {
  sentences: string[];
  typingSpeed?: number; // ms per character
  pauseDuration?: number; // ms to pause after sentence
  erasingSpeed?: number; // ms per character when erasing
  loopDelay?: number; // ms before starting next sentence
}

interface UseTypewriterState {
  displayText: string;
  isTyping: boolean;
  currentSentenceIndex: number;
  isCursorVisible: boolean;
}

/**
 * Custom hook for typewriter effect
 * Manages the state of text typing, pausing, and erasing
 */
export const useTypewriter = ({
  sentences,
  typingSpeed = 50,
  pauseDuration = 2000,
  erasingSpeed = 30,
  loopDelay = 500,
}: UseTypewriterConfig): UseTypewriterState => {
  const [displayText, setDisplayText] = useState<string>("");
  const [isTyping, setIsTyping] = useState<boolean>(true);
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState<number>(0);
  const [isCursorVisible, setIsCursorVisible] = useState<boolean>(true);

  const currentSentence = sentences[currentSentenceIndex] || "";

  // Cursor blinking effect (independent of typing)
  useEffect(() => {
    const cursorInterval = setInterval(() => {
      setIsCursorVisible((prev) => !prev);
    }, 500); // Blink every 500ms

    return () => clearInterval(cursorInterval);
  }, []);

  // Main typing/erasing logic
  useEffect(() => {
    let timeout: NodeJS.Timeout;

    if (isTyping) {
      // Typing phase: add characters one by one
      if (displayText.length < currentSentence.length) {
        timeout = setTimeout(() => {
          setDisplayText(currentSentence.slice(0, displayText.length + 1));
        }, typingSpeed);
      } else {
        // Finished typing, pause before erasing
        timeout = setTimeout(() => {
          setIsTyping(false);
        }, pauseDuration);
      }
    } else {
      // Erasing phase: remove characters one by one
      if (displayText.length > 0) {
        timeout = setTimeout(() => {
          setDisplayText(displayText.slice(0, -1));
        }, erasingSpeed);
      } else {
        // Finished erasing, move to next sentence
        timeout = setTimeout(() => {
          setCurrentSentenceIndex((prev) => (prev + 1) % sentences.length);
          setIsTyping(true);
        }, loopDelay);
      }
    }

    return () => clearTimeout(timeout);
  }, [
    displayText,
    isTyping,
    currentSentence,
    typingSpeed,
    pauseDuration,
    erasingSpeed,
    loopDelay,
    sentences,
  ]);

  return {
    displayText,
    isTyping,
    currentSentenceIndex,
    isCursorVisible,
  };
};
