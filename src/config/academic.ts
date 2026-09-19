// System-wide Academic Configuration
// Configurable thresholds, grading scales, and academic constants

export const ACADEMIC_CONFIG = {
  // Mandatory minimum attendance threshold for examination eligibility
  MIN_ATTENDANCE_REQUIREMENT: 75, // 75%

  // Label constants
  WARNING_LABEL: 'LOW ATTENDANCE',
  ELIGIBLE_LABEL: 'EXAMINATION ELIGIBLE',
  SHORTAGE_LABEL: 'ATTENDANCE SHORTAGE',

  // Check if student meets attendance threshold
  isEligibleForExams: (percentage: number): boolean => {
    return percentage >= ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT;
  },

  // Calculate standard letter grade based on percentage
  calculateGrade: (percentage: number): { grade: string; passed: boolean; label: string } => {
    if (percentage >= 90) return { grade: 'S', passed: true, label: 'Outstanding' };
    if (percentage >= 80) return { grade: 'A', passed: true, label: 'Excellent' };
    if (percentage >= 70) return { grade: 'B', passed: true, label: 'Very Good' };
    if (percentage >= 60) return { grade: 'C', passed: true, label: 'Good' };
    if (percentage >= 50) return { grade: 'D', passed: true, label: 'Satisfactory' };
    return { grade: 'F', passed: false, label: 'Failed' };
  },
};
