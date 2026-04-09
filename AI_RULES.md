# AI Rules for Máxima Agronegócios - Controladoria

## Tech Stack Overview

- **Frontend Framework**: React 19.2.4 with TypeScript 6.0.2
- **Routing**: React Router DOM 7.14.0 for client-side navigation
- **Backend/Database**: Supabase (@supabase/supabase-js 2.103.0) for authentication, PostgreSQL database, and real-time subscriptions
- **Styling**: Custom CSS with CSS variables (no UI component library) - all styling is done through inline styles and the global `src/index.css`
- **Maps**: Leaflet 1.9.4 with react-leaflet 5.0.0 for interactive geospatial visualization
- **PDF Generation**: jsPDF 4.2.1 with jspdf-autotable 5.0.7 for delivery reports and checklists
- **Geospatial Data**: togeojson 0.16.0 and xmldom 0.6.0 for KML file parsing and conversion
- **Date Handling**: date-fns 4.1.0 for date formatting and manipulation
- **Icons**: lucide-react 1.8.0 for consistent iconography throughout the app
- **Build Tool**: Vite 8.0.4 for fast development and optimized production builds

## Library Usage Rules

### UI Components & Styling
- **DO NOT** install or use any UI component libraries (shadcn/ui, Material-UI, Ant Design, etc.)
- **DO** use inline styles with CSS variables defined in `src/index.css`
- **DO** use the existing design system tokens (colors, spacing, typography) from `:root` CSS variables
- **DO** follow the established pattern of card-based layouts with `.card`, `.btn-primary`, `.input-field` classes

### Icons
- **ALWAYS** use `lucide-react` for icons - it's already installed
- **DO NOT** install react-icons, heroicons, or any other icon library
- **EXAMPLE**: `import { Users, MapPin, Truck } from 'lucide-react';`

### Maps & Geospatial
- **ALWAYS** use Leaflet + react-leaflet for map rendering
- **DO** use togeojson for KML file parsing
- **DO** sanitize coordinates before rendering (see `sanitizeCoordinates` in Pastures.tsx)
- **DO NOT** install mapbox-gl, google-maps-react, or alternative mapping libraries

### PDF Generation
- **ALWAYS** use jsPDF with jspdf-autotable for generating delivery reports
- **DO** follow the pattern in `src/utils/pdfGenerator.ts` for consistent PDF formatting
- **DO NOT** install pdfmake, react-pdf, or alternative PDF libraries

### Forms & Validation
- **DO** use native HTML5 form validation (`required`, `type="email"`, etc.)
- **DO NOT** install react-hook-form, formik, or yup
- **DO** handle form state with React useState hooks

### Date Handling
- **ALWAYS** use date-fns for date formatting and manipulation
- **DO NOT** install moment.js, dayjs, or luxon
- **EXAMPLE**: `import { format, addDays } from 'date-fns';`

### State Management
- **DO** use React's built-in useState and useEffect hooks
- **DO NOT** install Redux, Zustand, Jotai, or any state management library
- **DO** lift state up to parent components when needed for sharing

### Data Fetching
- **ALWAYS** use Supabase client directly for all database operations
- **DO NOT** install axios, react-query, or SWR
- **DO** follow the pattern: `const { data, error } = await supabase.from('table').select('*')`

## Code Style & Patterns

### Component Structure
- **DO** use functional components with TypeScript
- **DO** define prop interfaces with clear types
- **DO** follow the pattern: imports → interface → component → export
- **EXAMPLE**:
```typescript
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';

interface MyComponentProps {
  profile: Profile | null;
}

const MyComponent: React.FC<MyComponentProps> = ({ profile }) => {
  // Component logic
  return <div>...</div>;
};

export default MyComponent;
```

### Styling Conventions
- **DO** use inline styles for component-specific styling
- **DO** reference CSS variables: `color: 'var(--primary-dark)'`
- **DO** use the established color palette (primary-dark, primary-neon, accent-brown, support-green, etc.)
- **DO** apply utility classes from index.css: `.card`, `.btn-primary`, `.input-field`, `.text-overline`

### Database Operations
- **DO** always check for `profile?.farm_id` before querying farm-specific data
- **DO** handle errors gracefully with user-friendly messages
- **DO** use `.select()` with specific columns or joins when needed
- **EXAMPLE**:
```typescript
const { data, error } = await supabase
  .from('lots')
  .select(`
    *,
    pastures(name),
    supplements(name, consumption_g_day)
  `)
  .eq('farm_id', profile.farm_id);
```

### File Organization
- **DO** place pages in `src/pages/`
- **DO** place reusable components in `src/components/`
- **DO** place utility functions in `src/utils/`
- **DO** define all TypeScript types in `src/types/index.ts`
- **DO** keep the Supabase client in `src/lib/supabase.ts`

## Feature-Specific Rules

### Authentication
- **DO** use Supabase Auth for all authentication flows
- **DO** check session state in App.tsx and redirect accordingly
- **DO** store user profile data in the `profiles` table linked to auth.users

### Map Features (Pastures Page)
- **DO** support KML file upload and parsing
- **DO** sanitize GeoJSON coordinates before rendering
- **DO** allow users to assign pastures to retiros (organizational units)
- **DO** provide visual feedback for selected features on the map

### Distribution Planning
- **DO** calculate weekly supplement needs based on animal count × consumption × 7 days
- **DO** respect truck capacity when generating delivery routes
- **DO** generate PDF checklists with delivery stops and verification fields

### Multi-tenancy
- **DO** always filter data by `farm_id` to ensure data isolation
- **DO** link all farm-specific entities (retiros, pastures, lots, supplements) to the farm
- **DO** allow users to invite team members via signup link

## Performance Considerations

- **DO** use `loading` state to show feedback during async operations
- **DO** fetch data in useEffect hooks with proper dependency arrays
- **DO** avoid unnecessary re-renders by memoizing expensive calculations
- **DO NOT** fetch all data on every render - cache when appropriate

## Accessibility & UX

- **DO** provide loading states with meaningful messages
- **DO** use semantic HTML elements (button, input, select, etc.)
- **DO** include aria-labels for icon-only buttons
- **DO** ensure sufficient color contrast (already handled by design system)
- **DO** make forms keyboard-navigable

## Security Rules

- **DO** validate user permissions before showing admin-only features
- **DO** use Supabase Row Level Security (RLS) policies on the database
- **DO NOT** expose sensitive data in client-side code
- **DO** sanitize user inputs before database operations

## Prohibited Actions

- **DO NOT** install UI component libraries
- **DO NOT** install alternative icon libraries
- **DO NOT** install state management libraries
- **DO NOT** install form validation libraries
- **DO NOT** install alternative date libraries
- **DO NOT** install CSS frameworks (Tailwind, Bootstrap, etc.)
- **DO NOT** create new CSS files - use index.css and inline styles only

## When Adding New Features

1. Check if existing utilities/components can be reused
2. Follow the established file structure and naming conventions
3. Use TypeScript interfaces from `src/types/index.ts` or extend them
4. Maintain consistency with the existing design system
5. Test with the existing Supabase schema
6. Ensure mobile responsiveness (the app has mobile breakpoints at 1024px and 640px)

## Design System Reference

### Colors
- Primary: `--primary-dark` (#283b2f), `--primary-neon` (#76ab3d)
- Accent: `--accent-brown` (#b38053)
- Support: `--support-beige-yellow`, `--support-beige`, `--support-green-light`
- Backgrounds: `--main-bg`, `--card-bg`, `--sidebar-bg`

### Typography
- Display/Titles: `--font-display` (Outfit)
- Body: `--font-body` (Inter)

### Spacing & Layout
- Use the established grid system: `.section-grid`, `.grid-container`
- Card padding: 24px (desktop), 16px (mobile)
- Gap between elements: 16px-32px depending on hierarchy

This document should be referenced whenever making changes to ensure consistency and maintainability.