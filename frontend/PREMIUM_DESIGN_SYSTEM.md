# Premium Design System Documentation

## Overview

This design system implements a **premium, minimal, enterprise-grade** UI inspired by Google Material 3, Notion, and Linear.app. The design emphasizes glassmorphism, vibrant gradients, rounded corners (20px+), and smooth micro-interactions.

## Color Palette

### Background & Surface
- **`--bg`**: `#050816` (230 50% 4%) - Main app background (dark)
- **`--bg-elevated`**: `#0B1020` (230 40% 7%) - Cards, panels, nav, modals
- **`--border-subtle`**: `#1F2435` (220 25% 18%) - Card borders, dividers

### Primary Accents
- **`--accent-primary`**: `#4F46E5` (252 70% 58%) - Primary buttons, main highlights
- **`--accent-primary-soft`**: `#312E81` (252 45% 35%) - Soft backgrounds for badges, chips
- **`--accent-secondary`**: `#06B6D4` (188 95% 43%) - Secondary actions, links, icons
- **`--accent-glow`**: `#22C55E` (142 71% 45%) - AI/status glow, small accents

### Status Colors
- **`--danger`**: `#EF4444` (0 84% 60%) - Errors, destructive actions
- **`--warning`**: `#F59E0B` (38 92% 50%) - Warnings, "in progress"
- **`--success`**: `#22C55E` (142 71% 45%) - Success toasts, success states

### Text Colors
- **`--text-primary`**: `#F9FAFB` (210 20% 98%) - Main text
- **`--text-secondary`**: `#9CA3AF` (215 16% 65%) - Descriptions, helper text
- **`--text-muted`**: `#6B7280` (215 13% 50%) - Labels, meta info
- **`--text-on-accent`**: `#F9FAFB` (210 20% 98%) - Text inside buttons/chips

## Typography

### Font Family
- **Primary**: `Inter` (system fallback: `system-ui, -apple-system, sans-serif`)
- **Weights**: 400 (regular), 500 (medium), 600 (semibold), 700 (bold)

### Scale
- **xs**: `0.75rem` (12px) - Labels, meta
- **sm**: `0.875rem` (14px) - Helper text
- **base**: `1rem` (16px) - Body text
- **lg**: `1.125rem` (18px) - Large body
- **xl**: `1.25rem` (20px) - Small headings
- **2xl**: `1.5rem` (24px) - Section headings
- **3xl**: `1.875rem` (30px) - Page titles
- **4xl**: `2.25rem` (36px) - Hero titles
- **5xl**: `3rem` (48px) - Large hero titles

## Border Radius

- **`--radius`**: `1.25rem` (20px) - Default premium radius
- **`rounded-xl`**: `0.75rem` (12px) - Buttons, inputs
- **`rounded-2xl`**: `1.25rem` (20px) - Cards, panels
- **`rounded-3xl`**: `1.5rem` (24px) - Large containers

## Shadows & Glow

### Standard Shadows
- **`--shadow-sm`**: `0 2px 8px 0 hsl(0 0% 0% / 0.3)`
- **`--shadow-md`**: `0 4px 16px 0 hsl(0 0% 0% / 0.4)`
- **`--shadow-lg`**: `0 8px 32px 0 hsl(0 0% 0% / 0.5)`

### Glow Effects
- **`--shadow-glow`**: `0 0 24px 0 hsl(252 70% 58% / 0.3)` - Primary glow
- **`--shadow-glow-secondary`**: `0 0 24px 0 hsl(188 95% 43% / 0.3)` - Secondary glow

## Utility Classes

### Premium Cards
```tsx
<div className="premium-card">
  {/* Standard premium card with glassmorphism */}
</div>

<div className="premium-card-hover">
  {/* Card with hover lift effect */}
</div>

<div className="glass-card">
  {/* Glassmorphism card with backdrop blur */}
</div>
```

### Gradient Text
```tsx
<h1 className="gradient-text">
  {/* Full gradient: primary → secondary → glow */}
</h1>

<h2 className="gradient-text-primary">
  {/* Primary gradient only */}
</h2>
```

### Hover Effects
```tsx
<div className="hover-lift">
  {/* Subtle lift with shadow on hover */}
</div>

<div className="hover-glow">
  {/* Glow effect on hover */}
</div>
```

### Glow Effects
```tsx
<div className="glow-primary">
  {/* Primary accent glow */}
</div>

<div className="glow-secondary">
  {/* Secondary accent glow */}
</div>

<div className="glow-success">
  {/* Success/accent-glow */}
</div>
```

### Animations
```tsx
<div className="animate-fade-in">
  {/* Fade in animation */}
</div>

<div className="animate-scale-in">
  {/* Scale in animation */}
</div>

<div className="animate-slide-up">
  {/* Slide up animation */}
</div>
```

### Premium Buttons
```tsx
<button className="btn-premium bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent">
  Premium Button
</button>
```

## Component Patterns

### Navigation Items
- **Active State**: `bg-accent-primary/20 text-accent-primary shadow-lg shadow-accent-primary/20 border border-accent-primary/30`
- **Hover State**: `hover:bg-bg-elevated/50 hover:text-text-primary`
- **Rounded**: `rounded-xl` (12px)

### Cards
- **Base**: `premium-card` or `glass-card`
- **Border**: `border border-border-subtle/50`
- **Padding**: `p-6` (24px)
- **Spacing**: `gap-6` (24px) between cards

### Buttons
- **Primary**: `bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent rounded-xl`
- **Secondary**: `bg-accent-secondary hover:bg-accent-secondary/90 text-text-on-accent rounded-xl`
- **Ghost**: `hover:bg-bg-elevated/50 text-text-secondary hover:text-accent-primary rounded-xl`

### Inputs
- **Base**: `bg-bg-elevated border-border-subtle/50 rounded-xl`
- **Focus**: `focus:border-accent-primary focus:ring-2 focus:ring-accent-primary/20`

## Spacing Scale

- **xs**: `0.25rem` (4px)
- **sm**: `0.5rem` (8px)
- **md**: `1rem` (16px)
- **lg**: `1.5rem` (24px)
- **xl**: `2rem` (32px)
- **2xl**: `3rem` (48px)
- **3xl**: `4rem` (64px)

## Responsive Breakpoints

- **sm**: `640px` - Mobile landscape
- **md**: `768px` - Tablets
- **lg**: `1024px` - Laptops
- **xl**: `1280px` - Desktops
- **2xl**: `1400px` - Large desktops

## Animation Guidelines

### Duration
- **Fast**: `150ms` - Hover states, quick interactions
- **Medium**: `300ms` - Standard transitions
- **Slow**: `500ms` - Page transitions, complex animations

### Easing
- **Default**: `cubic-bezier(0.4, 0, 0.2, 1)` - Material Design standard
- **Ease-out**: `ease-out` - Entrances
- **Ease-in**: `ease-in` - Exits

### Micro-interactions
- **Scale on hover**: `hover:scale-105` or `hover:scale-110`
- **Lift effect**: `hover:-translate-y-1` with shadow
- **Glow on hover**: `hover:shadow-[0_0_24px_0_hsl(var(--accent-primary)/0.3)]`

## Best Practices

1. **Always use semantic color tokens** - Never hardcode hex values
2. **Consistent border radius** - Use 20px (rounded-2xl) for cards, 12px (rounded-xl) for buttons
3. **Glassmorphism sparingly** - Use for elevated surfaces, not everything
4. **Gradients for emphasis** - Use gradient text for hero sections and important headings
5. **Smooth animations** - Keep transitions under 300ms for responsiveness
6. **Mobile-first** - Design for mobile, enhance for desktop
7. **Accessibility** - Maintain WCAG AA contrast ratios
8. **Dark mode optimized** - All colors work in dark mode by default

## Usage Examples

### Premium Card with Hover
```tsx
<Card className="premium-card-hover border-accent-primary/10 hover:border-accent-primary/30">
  <CardHeader>
    <CardTitle className="text-lg font-bold text-text-primary">
      Title
    </CardTitle>
  </CardHeader>
  <CardContent>
    Content
  </CardContent>
</Card>
```

### Action Button
```tsx
<Button 
  className="btn-premium bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent rounded-xl"
  onClick={handleAction}
>
  <Icon className="mr-2 h-4 w-4" />
  Action
</Button>
```

### Navigation Item
```tsx
<Link 
  to="/path"
  className={`
    w-full rounded-xl px-4 py-3 transition-all duration-300
    ${isActive 
      ? 'bg-accent-primary/20 text-accent-primary shadow-lg shadow-accent-primary/20 border border-accent-primary/30' 
      : 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated/50'
    }
  `}
>
  <Icon />
  <span>Label</span>
</Link>
```

## File Structure

- **`src/index.css`** - Design system CSS variables and utilities
- **`tailwind.config.ts`** - Tailwind configuration with color tokens
- **`src/components/ui/`** - Base shadcn/ui components (extend these)
- **`src/components/layout/AppShell.tsx`** - Main layout component
- **`src/pages/`** - Page components using the design system

## Migration Notes

When updating existing components:
1. Replace hardcoded colors with semantic tokens
2. Update border radius to 20px for cards, 12px for buttons
3. Add hover effects using utility classes
4. Use gradient text for hero sections
5. Add glassmorphism to elevated surfaces
6. Implement smooth animations (300ms duration)

