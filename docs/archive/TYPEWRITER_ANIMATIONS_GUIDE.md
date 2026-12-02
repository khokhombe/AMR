# TypewriterHeadline Component - Animation Guide

## Overview

The `TypewriterHeadline` component now features **alternating animations** that cycle through different effects for visual variety and professional polish. Each sentence rotates between three distinct animation styles.

---

## Animation Sequence

The component automatically cycles through animations based on the sentence index:

### 1️⃣ **Sentence 1: Typewriter Effect** (Default)

```
"Send thousands of payments instantly"
```

- Character-by-character typing animation
- Configurable typing speed (default: 50ms per character)
- 2-second pause after completion
- Smooth character erasing
- Professional, trustworthy feel

**Perfect for:** First introduction, primary value proposition

---

### 2️⃣ **Sentence 2: Slide-In with Bounce**

```
"Reconcile automatically"
```

- Slides up from bottom with elastic bounce
- 500ms duration with cubic-bezier timing (bounce effect)
- Emphasizes key feature arrival
- Creates sense of system responsiveness
- Energy and movement

**Perfect for:** Secondary benefits, action-oriented features

---

### 3️⃣ **Sentence 3: Fade-In with Scale**

```
"Generate audit-ready reports"
```

- Fades in while subtly scaling from 95% to 100%
- 400ms smooth duration
- Gentle emphasis without distraction
- Professional, polished feel
- Concluding impact

**Perfect for:** Third point, call-to-action anchoring

---

## Component Usage

### Basic Usage (Auto-Alternating Animations)

```tsx
<TypewriterHeadline
  sentences={[
    "Send thousands of payments instantly",
    "Reconcile automatically",
    "Generate audit-ready reports",
  ]}
/>
```

✅ **Result:** Animations cycle automatically (typewriter → slide → fade → repeat)

---

### Custom Styling

```tsx
<TypewriterHeadline
  sentences={[
    "Send thousands of payments instantly",
    "Reconcile automatically",
    "Generate audit-ready reports",
  ]}
  textClassName="text-3xl md:text-4xl font-bold text-primary-300 min-h-[60px]"
  cursorClassName="bg-primary-300"
  typingSpeed={40}
  pauseDuration={2500}
  erasingSpeed={25}
  loopDelay={300}
/>
```

---

### Custom Sentences

```tsx
<TypewriterHeadline
  sentences={[
    "Scale your payment operations",
    "Automate reconciliation workflows",
    "Achieve compliance effortlessly",
  ]}
/>
```

---

## Props Reference

| Prop                 | Type       | Default                                                | Description                                     |
| -------------------- | ---------- | ------------------------------------------------------ | ----------------------------------------------- |
| `sentences`          | `string[]` | `["Send thousands...", "Reconcile...", "Generate..."]` | Text to cycle through                           |
| `typingSpeed`        | `number`   | `50`                                                   | Milliseconds per character (typing phase)       |
| `pauseDuration`      | `number`   | `2000`                                                 | Milliseconds to pause after each sentence       |
| `erasingSpeed`       | `number`   | `30`                                                   | Milliseconds per character (erasing phase)      |
| `loopDelay`          | `number`   | `500`                                                  | Milliseconds delay before next sentence         |
| `textClassName`      | `string`   | Sensible defaults                                      | Tailwind classes for text (size, color, weight) |
| `cursorClassName`    | `string`   | `bg-blue-600 dark:bg-blue-400`                         | Cursor color classes                            |
| `containerClassName` | `string`   | -                                                      | Additional classes for container div            |
| `showCounter`        | `boolean`  | `false`                                                | Show "1 of 3" indicator below text              |
| `animationType`      | `enum`     | `"typewriter"`                                         | Reserved for future single-animation override   |

---

## Animation Customization

### Tailwind Animations Added

The following custom animations have been added to `tailwind.config.js`:

#### `animate-fade-in-scale`

```css
0% {
  opacity: 0;
  transform: scale(0.95);
}
100% {
  opacity: 1;
  transform: scale(1);
}
duration: 400ms ease-out;
```

✨ **Subtle growth effect** - Professional, not jarring

#### `animate-slide-in-bounce`

```css
0% { opacity: 0; transform: translateY(20px); }
100% { opacity: 1; transform: translateY(0); }
Timing: Cubic-bezier bounce (0.68, -0.55, 0.265, 1.55)
Duration: 500ms
```

⚡ **Energetic slide with elastic bounce** - Engaging, dynamic

---

## Design Principles

### Why Alternating Animations?

1. **Visual Variety** - Prevents monotony in hero sections
2. **Context Matching** - Each animation reinforces the message:
   - Typewriter = careful, deliberate, trustworthy (typing data)
   - Slide-in = responsive, fast, action-oriented (reconciliation happening)
   - Fade-in = professional, polished, finality (reports delivered)
3. **Engagement** - Users watch more closely when animations change
4. **Professional Polish** - Subtle, purposeful movement conveys quality

### Accessibility

✅ All animations respect `prefers-reduced-motion` via Tailwind defaults  
✅ Screen reader still hears all content via hidden live region  
✅ No animation blocks functionality or readability

---

## Current Implementation Locations

### Dashboard Hero Section

[frontend/src/pages/Dashboard.tsx](frontend/src/pages/Dashboard.tsx#L155-L171)

```tsx
<TypewriterHeadline
  sentences={[
    "Send thousands of payments instantly",
    "Reconcile automatically",
    "Generate audit-ready reports",
  ]}
  typingSpeed={40}
  pauseDuration={2500}
  erasingSpeed={25}
  loopDelay={300}
  textClassName="text-3xl md:text-4xl font-bold text-primary-300 min-h-[60px]"
  cursorClassName="bg-primary-300"
/>
```

### HeroSection Component

[frontend/src/components/HeroSection.tsx](frontend/src/components/HeroSection.tsx#L73-L85)

```tsx
<TypewriterHeadline
  sentences={[
    "Send thousands of payments instantly",
    "Reconcile automatically",
    "Generate audit-ready reports",
  ]}
  typingSpeed={40}
  pauseDuration={2500}
  erasingSpeed={25}
  loopDelay={300}
  textClassName="text-2xl md:text-3xl font-bold text-primary-300 min-h-[60px]"
  cursorClassName="bg-primary-300"
/>
```

---

## Advanced Customization

### Override Animation Cycling

To disable auto-cycling and use a specific animation:

```tsx
// Currently: animationType is reserved for future use
// Current: Always cycles typewriter → slide → fade
```

### Add Custom Animation

To add a new animation to the cycle:

1. Add to `tailwind.config.js`:

```js
keyframes: {
  customEffect: {
    "0%": { /* ... */ },
    "100%": { /* ... */ },
  }
}
animation: {
  "custom-effect": "customEffect 0.5s ease-out forwards"
}
```

2. Update `TypewriterHeadline.tsx` `getAnimationClasses()`:

```tsx
case "custom":
  return "animate-custom-effect";
```

---

## Timing Recommendations

### For Fast-Paced Pages (SaaS, Tech)

```tsx
typingSpeed={25}        // Snappy
pauseDuration={1500}    // Brief pause
erasingSpeed={20}       // Quick erase
loopDelay={200}         // Minimal wait
```

### For Professional Pages (Finance, Legal)

```tsx
typingSpeed={40}        // Measured
pauseDuration={2500}    // Give time to read
erasingSpeed={30}       // Smooth erase
loopDelay={400}         // Respectful pause
```

### For Relaxed Pages (Wellness, Lifestyle)

```tsx
typingSpeed={60}        // Leisurely
pauseDuration={3000}    // Extended pause
erasingSpeed={40}       // Slow, deliberate
loopDelay={600}         // Breathing room
```

---

## Testing the Animations

### Local Testing

```bash
cd frontend
npm run dev
# Navigate to Dashboard or any page with TypewriterHeadline
# Watch as sentences cycle through: typewriter → slide → fade
```

### Animation Performance

- All animations use GPU-accelerated properties (`transform`, `opacity`)
- Smooth 60fps performance on modern browsers
- Minimal CPU/battery impact

---

## Future Enhancements

Possible future improvements:

- [ ] Per-sentence animation type override
- [ ] Animation timing adjustments via props
- [ ] Bounce/curve intensity customization
- [ ] Animation randomization option
- [ ] Custom easing function support

---

## Capitalization Standards

All default sentences now follow proper capitalization:

✅ **Correct:**

- "Send thousands of payments instantly"
- "Reconcile automatically"
- "Generate audit-ready reports"

❌ **Incorrect:**

- "send thousands of payments instantly"
- "reconcile automatically"
- "generate audit-ready reports"

---

## Summary

The `TypewriterHeadline` component now provides:

✅ **Three complementary animations** that rotate automatically  
✅ **Professional, context-appropriate effects** for financial product  
✅ **Proper sentence capitalization** throughout  
✅ **Customizable timing** for different brand personalities  
✅ **Accessibility built-in** (screen reader support, motion preferences respected)  
✅ **Zero external dependencies** (Tailwind CSS only)

Perfect for creating engaging, professional hero sections that communicate multiple value propositions without overwhelming the user! 🚀
