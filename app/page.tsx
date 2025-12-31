"use client";

import { AvatarCreator } from "@readyplayerme/react-avatar-creator";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";

// Dynamic import to avoid SSR issues with Three.js
const AvatarViewer = dynamic(() => import("./components/AvatarViewer"), {
  ssr: false,
  loading: () => (
    <div style={{ 
      width: "100vw", 
      height: "100vh", 
      display: "flex", 
      alignItems: "center", 
      justifyContent: "center",
      backgroundColor: "#0a0a0a",
      color: "#fff"
    }}>
      Loading Avatar Viewer...
    </div>
  ),
});

interface SavedAvatar {
  id: string;
  url: string;
  createdAt: string;
}

export default function AvatarPage() {
  const [savedAvatars, setSavedAvatars] = useState<SavedAvatar[]>([]);
  const [showCreator, setShowCreator] = useState(false);
  const [showGenderSelect, setShowGenderSelect] = useState(true);
  const [gender, setGender] = useState<"male" | "female">("male");
  const [creatorKey, setCreatorKey] = useState(Date.now());
  const [liveAvatarUrl, setLiveAvatarUrl] = useState<string | null>(null);

  // Load saved avatars from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("avatars");
    if (stored) {
      setSavedAvatars(JSON.parse(stored));
    }
  }, []);

  const handleGenderSelect = (selectedGender: "male" | "female") => {
    setGender(selectedGender);
    setCreatorKey(Date.now());
    setShowGenderSelect(false);
    setShowCreator(true);
  };

  const handleAvatarExported = (event: { data: { url: string } }) => {
    const avatarUrl = event.data.url;
    console.log(`Avatar URL is: ${avatarUrl}`);

    // Create new avatar entry
    const newAvatar: SavedAvatar = {
      id: crypto.randomUUID(),
      url: avatarUrl,
      createdAt: new Date().toISOString(),
    };

    // Save to localStorage
    const updatedAvatars = [...savedAvatars, newAvatar];
    localStorage.setItem("avatars", JSON.stringify(updatedAvatars));
    setSavedAvatars(updatedAvatars);

    // Show the saved avatars
    setShowCreator(false);
    setShowGenderSelect(false);
  };

  const deleteAvatar = (id: string) => {
    const updatedAvatars = savedAvatars.filter((avatar) => avatar.id !== id);
    localStorage.setItem("avatars", JSON.stringify(updatedAvatars));
    setSavedAvatars(updatedAvatars);
  };

  const startNewAvatar = () => {
    setShowGenderSelect(true);
    setShowCreator(false);
  };

  // Show Live Avatar Viewer when an avatar is selected
  if (liveAvatarUrl) {
    return (
      <AvatarViewer
        avatarUrl={liveAvatarUrl}
        onClose={() => setLiveAvatarUrl(null)}
      />
    );
  }

  return (
    <div style={{ width: "100%", minHeight: "100vh", backgroundColor: "#111" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 24px",
          borderBottom: "1px solid #333",
        }}
      >
        <h1 style={{ color: "#fff", margin: 0, fontSize: "24px" }}>
          Avatar Creator
        </h1>
        <button
          onClick={() => {
            if (showCreator || showGenderSelect) {
              setShowCreator(false);
              setShowGenderSelect(false);
            } else {
              startNewAvatar();
            }
          }}
          style={{
            padding: "10px 20px",
            backgroundColor: (showCreator || showGenderSelect) ? "#6366f1" : "#22c55e",
            color: "#fff",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: "500",
          }}
        >
          {(showCreator || showGenderSelect) ? `View Saved (${savedAvatars.length})` : "Create New"}
        </button>
      </div>

      {/* Gender Selection Screen */}
      {showGenderSelect && !showCreator && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "calc(100vh - 65px)",
            gap: "40px",
          }}
        >
          <h2 style={{ color: "#fff", fontSize: "28px", margin: 0 }}>
            Choose your avatar type
          </h2>
          <div style={{ display: "flex", gap: "30px" }}>
            <button
              onClick={() => handleGenderSelect("male")}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "16px",
                padding: "40px 60px",
                backgroundColor: "#1a1a1a",
                border: "2px solid #333",
                borderRadius: "16px",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = "#6366f1";
                e.currentTarget.style.backgroundColor = "#222";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = "#333";
                e.currentTarget.style.backgroundColor = "#1a1a1a";
              }}
            >
              <span style={{ fontSize: "64px" }}>👨</span>
              <span style={{ color: "#fff", fontSize: "20px", fontWeight: "500" }}>
                Male
              </span>
            </button>
            <button
              onClick={() => handleGenderSelect("female")}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "16px",
                padding: "40px 60px",
                backgroundColor: "#1a1a1a",
                border: "2px solid #333",
                borderRadius: "16px",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = "#ec4899";
                e.currentTarget.style.backgroundColor = "#222";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = "#333";
                e.currentTarget.style.backgroundColor = "#1a1a1a";
              }}
            >
              <span style={{ fontSize: "64px" }}>👩</span>
              <span style={{ color: "#fff", fontSize: "20px", fontWeight: "500" }}>
                Female
              </span>
            </button>
          </div>
        </div>
      )}

      {showCreator && (
        /* Avatar Creator */
        <div style={{ width: "100%", height: "calc(100vh - 65px)" }}>
          <AvatarCreator
            key={creatorKey}
            subdomain="demo"
            config={{
              clearCache: true,
              bodyType: "fullbody",
              quickStart: false,
              language: "en",
              gender: gender,
            }}
            style={{ width: "100%", height: "100%" }}
            onAvatarExported={handleAvatarExported}
          />
        </div>
      )}

      {!showCreator && !showGenderSelect && (
        /* Saved Avatars Grid */
        <div style={{ padding: "24px" }}>
          <h2 style={{ color: "#fff", marginBottom: "20px" }}>
            Saved Avatars ({savedAvatars.length})
          </h2>

          {savedAvatars.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "60px",
                color: "#888",
              }}
            >
              <p style={{ fontSize: "18px" }}>No avatars saved yet.</p>
              <p>Create your first avatar to see it here!</p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: "20px",
              }}
            >
              {savedAvatars.map((avatar) => (
                <div
                  key={avatar.id}
                  style={{
                    backgroundColor: "#1a1a1a",
                    borderRadius: "12px",
                    padding: "16px",
                    border: "1px solid #333",
                  }}
                >
                  {/* Avatar Preview Image */}
                  <div
                    style={{
                      width: "100%",
                      height: "200px",
                      backgroundColor: "#222",
                      borderRadius: "8px",
                      marginBottom: "12px",
                      overflow: "hidden",
                    }}
                  >
                    <img
                      src={avatar.url.replace(".glb", ".png")}
                      alt="Avatar"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                    />
                  </div>

                  {/* Avatar Info */}
                  <p
                    style={{
                      color: "#888",
                      fontSize: "12px",
                      marginBottom: "12px",
                    }}
                  >
                    Created: {new Date(avatar.createdAt).toLocaleString()}
                  </p>

                  {/* Actions */}
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      onClick={() => setLiveAvatarUrl(avatar.url)}
                      style={{
                        flex: "1 1 100%",
                        padding: "10px 12px",
                        backgroundColor: "#22c55e",
                        color: "#fff",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontSize: "14px",
                        fontWeight: "600",
                        marginBottom: "8px",
                      }}
                    >
                      🎭 Go Live with Face Tracking
                    </button>
                    <a
                      href={avatar.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        flex: 1,
                        padding: "8px 12px",
                        backgroundColor: "#6366f1",
                        color: "#fff",
                        border: "none",
                        borderRadius: "6px",
                        textDecoration: "none",
                        textAlign: "center",
                        fontSize: "13px",
                      }}
                    >
                      Download .glb
                    </a>
                    <button
                      onClick={() => navigator.clipboard.writeText(avatar.url)}
                      style={{
                        padding: "8px 12px",
                        backgroundColor: "#333",
                        color: "#fff",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      Copy URL
                    </button>
                    <button
                      onClick={() => deleteAvatar(avatar.id)}
                      style={{
                        padding: "8px 12px",
                        backgroundColor: "#dc2626",
                        color: "#fff",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
