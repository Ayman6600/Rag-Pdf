# Design System Documentation

## Overview

This design system is built on top of **shadcn/ui** and **Tailwind CSS**, providing a consistent, accessible, and scalable foundation for the RAG Document Retrieval System.

## Design Principles

1. **Consistency**: All components follow the same visual language
2. **Accessibility**: WCAG 2.1 AA compliant by default
3. **Responsiveness**: Mobile-first approach with progressive enhancement
4. **Performance**: Minimal CSS, optimized animations
5. **Developer Experience**: Type-safe, well-documented, easy to extend

## Color System

### Base Colors (HSL)

All colors are defined in HSL format using CSS custom properties for easy theme switching.

#### Light Theme
- **Background**: `hsl(210 20% 98%)` - Very light blue-gray
- **Foreground**: `hsl(222 47% 11%)` - Dark blue-gray text
- **Primary**: `hsl(217 91% 60%)` - Vibrant blue
- **Accent**: `hsl(262 83% 58%)` - Purple accent
- **Muted**: `hsl(214 32% 91%)` - Light gray for subtle backgrounds

#### Dark Theme
- **Background**: `hsl(222 47% 6%)` - Very dark blue-gray
- **Foreground**: `hsl(210 40% 98%)` - Light text
- **Primary**: `hsl(217 91% 60%)` - Same vibrant blue (maintains brand)
- **Accent**: `hsl(262 83% 58%)` - Same purple accent
- **Muted**: `hsl(217 33% 17%)` - Dark gray for subtle backgrounds

### Usage

```tsx
// Use semantic color tokens
<div className="bg-background text-foreground">
  <button className="bg-primary text-primary-foreground">
    Primary Action
  </button>
</div>
```

## Typography

### Font Family
- **Primary**: `Inter` (system fallback: `system-ui, -apple-system, sans-serif`)
- **Monospace**: System monospace for code

### Scale
- **xs**: `0.75rem` (12px)
- **sm**: `0.875rem` (14px)
- **base**: `1rem` (16px)
- **lg**: `1.125rem` (18px)
- **xl**: `1.25rem` (20px)
- **2xl**: `1.5rem` (24px)
- **3xl**: `1.875rem` (30px)
- **4xl**: `2.25rem` (36px)

### Usage

```tsx
<h1 className="text-3xl font-semibold tracking-tight">
  Page Title
</h1>
<p className="text-muted-foreground">
  Supporting text
</p>
```

## Spacing

Based on 4px base unit (Tailwind default):

- **xs**: `0.25rem` (4px)
- **sm**: `0.5rem` (8px)
- **md**: `1rem` (16px)
- **lg**: `1.5rem` (24px)
- **xl**: `2rem` (32px)
- **2xl**: `3rem` (48px)

### Container Padding
- **Mobile**: `1rem` (16px)
- **Tablet**: `1.5rem` (24px)
- **Desktop**: `2rem` (32px)

## Border Radius

- **Base**: `0.75rem` (12px) - `--radius` variable
- **sm**: `calc(var(--radius) - 4px)` = 8px
- **md**: `calc(var(--radius) - 2px)` = 10px
- **lg**: `var(--radius)` = 12px
- **full**: `9999px` (for pills/circles)

## Shadows

Three-tier shadow system with theme-aware opacity:

### Light Theme
- **sm**: `0 1px 2px 0 hsl(222 47% 11% / 0.05)`
- **md**: `0 4px 6px -1px hsl(222 47% 11% / 0.1)`
- **lg**: `0 10px 15px -3px hsl(222 47% 11% / 0.1)`

### Dark Theme
- **sm**: `0 1px 2px 0 hsl(0 0% 0% / 0.3)`
- **md**: `0 4px 6px -1px hsl(0 0% 0% / 0.4)`
- **lg**: `0 10px 15px -3px hsl(0 0% 0% / 0.5)`

## Components

### Button Variants
- **default**: Primary action (blue background)
- **destructive**: Dangerous actions (red)
- **outline**: Secondary actions (border only)
- **ghost**: Tertiary actions (no border, hover background)
- **link**: Text link style

### Card
- White/dark background with subtle border
- Padding: `1.5rem` (24px)
- Border radius: `var(--radius)`
- Shadow: `sm` on hover

### Badge
- Small, rounded pills for labels
- Variants: default, secondary, destructive, outline

## Animations

### Transitions
- **Default**: `150ms cubic-bezier(0.4, 0, 0.2, 1)`
- **Fast**: `100ms`
- **Slow**: `300ms`

### Keyframes
- **fade-in**: Opacity 0 → 1
- **scale-in**: Scale 0.95 → 1 with fade
- **slide-in-right**: Translate X 100% → 0

### Usage

```tsx
<div className="animate-fade-in">
  Content appears smoothly
</div>
```

## Responsive Breakpoints

- **sm**: `640px` - Small tablets
- **md**: `768px` - Tablets
- **lg**: `1024px` - Laptops (sidebar becomes fixed)
- **xl**: `1280px` - Desktops
- **2xl**: `1400px` - Large desktops

## Accessibility

### Focus States
- All interactive elements have visible focus rings
- Color: `hsl(var(--ring))` (primary blue)
- Width: `2px`
- Offset: `2px`

### ARIA Labels
- All icon-only buttons have `sr-only` text
- Navigation items properly labeled
- Form inputs have associated labels

### Keyboard Navigation
- Tab order follows visual hierarchy
- Sidebar can be toggled with `Cmd/Ctrl + B`
- All interactive elements keyboard accessible

## Utility Classes

### Layout
- `.container`: Centered container with responsive padding
- `.section-spacing`: Consistent vertical spacing (`py-20 px-4`)

### Effects
- `.hover-lift`: Subtle lift on hover (shadow + translate)
- `.glass-effect`: Frosted glass background (`bg-surface/80 backdrop-blur-sm`)
- `.gradient-text`: Gradient text effect (primary color)

## Best Practices

1. **Always use semantic color tokens** - Never hardcode colors
2. **Use spacing scale** - Don't use arbitrary values
3. **Mobile-first** - Design for mobile, enhance for desktop
4. **Test in both themes** - Ensure contrast and readability
5. **Use shadcn/ui components** - Don't reinvent basic primitives
6. **Keep animations subtle** - Enhance UX without being distracting

## Customization

To customize the design system:

1. **Colors**: Edit CSS variables in `src/index.css`
2. **Spacing**: Modify Tailwind config in `tailwind.config.ts`
3. **Components**: Extend shadcn/ui components in `src/components/ui/`
4. **Typography**: Update font family in `tailwind.config.ts`

