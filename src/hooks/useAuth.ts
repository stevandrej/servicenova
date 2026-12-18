import { useCallback, useEffect, useState } from "react";
import { auth, googleProvider } from "../config/firebase";
import { signInWithPopup, signOut, onAuthStateChanged, User } from "firebase/auth";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      navigate({ to: "/dashboard" });
    } catch (error) {
      console.error("Error signing in with Google:", error);
    }
  }, [navigate]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      await navigate({ to: "/login" });
      // The route guard reads the cached ["auth", "user"] (staleTime
      // Infinity), so without this the Back button walked straight back into
      // the garage with the signed-out user's vehicles still on screen.
      // Cleared after navigating, so the screens being left don't refetch.
      queryClient.clear();
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }, [navigate, queryClient]);

  return { user, loading, login, logout };
};
