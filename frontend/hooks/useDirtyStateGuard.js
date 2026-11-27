"use client";

import { useState, useCallback } from "react";

export function useDirtyStateGuard({ isDirty = false, onClose, isOpen = true }) {
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const handleAttemptClose = useCallback(() => {
    if (isDirty) {
      setShowDiscardModal(true);
    } else {
      onClose?.();
    }
  }, [isDirty, onClose]);

  const confirmDiscard = useCallback(() => {
    setShowDiscardModal(false);
    onClose?.();
  }, [onClose]);

  const cancelDiscard = useCallback(() => {
    setShowDiscardModal(false);
  }, []);

  const handleBackdropClick = useCallback(
    (e) => {
      if (e.target === e.currentTarget) {
        handleAttemptClose();
      }
    },
    [handleAttemptClose]
  );

  return {
    showDiscardModal,
    handleAttemptClose,
    confirmDiscard,
    cancelDiscard,
    handleBackdropClick,
  };
}

export default useDirtyStateGuard;
