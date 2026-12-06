import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';
import { Spinner } from './ui';

export const ProtectedRoute: React.FC<{ allowedRoles?: Role[] }> = ({ allowedRoles }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { pathname } = useLocation();

  if (isLoading) return <div className="shell"><Spinner /></div>;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
};
