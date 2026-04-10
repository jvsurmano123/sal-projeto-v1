import { useEffect, useState } from 'react';

/**
 * Custom hook to implement a native-like pull-to-refresh behavior.
 * @param onRefresh Async function to call when refresh is triggered.
 * @returns boolean 'pulling' state to show loading indicators.
 */
export function usePullToRefresh(onRefresh: () => Promise<void>) {
  const [pulling, setPulling] = useState(false);
  
  useEffect(() => {
    let startY = 0;
    let pulling_distance = 0;
    
    const handleTouchStart = (e: TouchEvent) => {
      // Only start pulling if we are at the very top of the page
      if (window.scrollY === 0) {
        startY = e.touches[0].clientY;
      }
    };
    
    const handleTouchMove = (e: TouchEvent) => {
      if (window.scrollY === 0 && startY > 0) {
        pulling_distance = e.touches[0].clientY - startY;
        // If pulled down more than 80px, set pulling state
        if (pulling_distance > 100 && !pulling) {
            // Optional: You could show a visual indicator here
        }
      }
    };
    
    const handleTouchEnd = async (e: TouchEvent) => {
      const endY = e.changedTouches[0].clientY;
      const distance = endY - startY;
      
      if (window.scrollY === 0 && distance > 120) {
        setPulling(true);
        try {
          await onRefresh();
        } finally {
          setPulling(false);
        }
      }
      startY = 0;
      pulling_distance = 0;
    };
    
    document.addEventListener('touchstart', handleTouchStart);
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('touchend', handleTouchEnd);
    
    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [onRefresh, pulling]);
  
  return pulling;
}
