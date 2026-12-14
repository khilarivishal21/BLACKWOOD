export const getRoleHomePath = (role) => {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'RECEPTIONIST':
      return '/receptionist/dashboard';
    case 'CUSTOMER':
    default:
      return '/dashboard';
  }
};
