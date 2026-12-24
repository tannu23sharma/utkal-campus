import { useCallback, useEffect, useRef, useState } from 'react';

export function useAuthKeyboardFocus() {
    const [isInputFocused, setIsInputFocused] = useState(false);
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
    const blurTimerRef = useRef(null);
    const baselineHeightRef = useRef(
        typeof window !== 'undefined'
            ? window.visualViewport?.height || window.innerHeight
            : 0
    );

    useEffect(() => {
        const vv = window.visualViewport;
        if (!vv) return;

        const update = () => {
            const currentHeight = vv.height;
            if (currentHeight > baselineHeightRef.current) {
                baselineHeightRef.current = currentHeight;
            }
            const dropped = baselineHeightRef.current - currentHeight > 100;
            setIsKeyboardOpen(dropped);
        };

        update();
        vv.addEventListener('resize', update);
        return () => vv.removeEventListener('resize', update);
    }, []);

    useEffect(() => {
        return () => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        };
    }, []);

    const onFocus = useCallback(() => {
        if (blurTimerRef.current) {
            clearTimeout(blurTimerRef.current);
            blurTimerRef.current = null;
        }
        setIsInputFocused(true);
    }, []);

    const onBlur = useCallback(() => {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        blurTimerRef.current = setTimeout(() => {
            setIsInputFocused(false);
            blurTimerRef.current = null;
        }, 120);
    }, []);

    const preventBlur = useCallback((e) => {
        e.preventDefault();
    }, []);

    const hideBelowButton = isInputFocused && isKeyboardOpen;

    return {
        isInputFocused,
        isKeyboardOpen,
        hideBelowButton,
        inputFocusProps: { onFocus, onBlur },
        submitButtonProps: { onPointerDown: preventBlur },
    };
}
