import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import client, { tokenStorage } from "../api/client";
import { API_BASE_URL } from "../config/env";
import { colors } from "../config/theme";

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function initials(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";
}

function safeLinkUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function imageUri(path, apiPath = false) {
  if (typeof path !== "string" || !path.trim()) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = apiPath
    ? API_BASE_URL.replace(/\/+$/, "")
    : new URL(API_BASE_URL).origin;
  return `${base}/${path.replace(/^\/+/, "")}`;
}

function AuthenticatedImage({ uri, style, resizeMode = "cover", fallbackText = "Image unavailable" }) {
  const [token, setToken] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    let active = true;
    setToken(null);
    setFailed(false);
    setRetried(false);
    tokenStorage.get()
      .then((accessToken) => {
        if (!active) return;
        if (accessToken) setToken(accessToken);
        else setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, [uri]);

  const handleError = async () => {
    if (retried) {
      setFailed(true);
      return;
    }
    setRetried(true);
    try {
      await client.get("/auth/me");
      const refreshedToken = await tokenStorage.get();
      if (refreshedToken) setToken(refreshedToken);
      else setFailed(true);
    } catch {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <View style={[style, styles.imagePlaceholder]}>
        <Text style={styles.imagePlaceholderText}>{fallbackText}</Text>
      </View>
    );
  }
  if (!token) {
    return (
      <View style={[style, styles.imagePlaceholder]}>
        <ActivityIndicator size="small" color={colors.blue} />
      </View>
    );
  }

  let headers;
  try {
    if (new URL(uri).origin === new URL(API_BASE_URL).origin) {
      headers = { Authorization: `Bearer ${token}` };
    }
  } catch {
    return (
      <View style={[style, styles.imagePlaceholder]}>
        <Text style={styles.imagePlaceholderText}>{fallbackText}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri, headers }}
      style={style}
      resizeMode={resizeMode}
      onError={handleError}
    />
  );
}

export default function AnnouncementCard({ announcement }) {
  const [selectedImageIndex, setSelectedImageIndex] = useState(null);
  const isBirthday = announcement.kind === "birthday";
  const description = announcement.message || announcement.body || announcement.description;
  const publicationDate = formatDate(announcement.publish_at || announcement.created_at);
  const images = Array.isArray(announcement.images)
    ? announcement.images.filter((image) => image?.image_url)
    : announcement.image_url
      ? [{ id: announcement.image_url, filename: "Announcement image", image_url: announcement.image_url }]
      : [];
  const links = Array.isArray(announcement.links)
    ? announcement.links
      .map((link) => ({ ...link, href: safeLinkUrl(link?.url) }))
      .filter((link) => link.href && typeof link.text === "string" && link.text.trim())
    : [];
  const category = announcement.category === "hr"
    ? "HR"
    : (announcement.category || "general").replace(/^./, (letter) => letter.toUpperCase());
  const author = [announcement.author_name, announcement.author_designation || announcement.author_role_label]
    .filter(Boolean)
    .join(" — ");
  const selectedImage = selectedImageIndex == null ? null : images[selectedImageIndex];

  const openLink = async (url) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Could not open link", "Check that a browser is available, then try again.");
    }
  };

  return (
    <View style={[styles.card, announcement.priority === "urgent" && styles.urgentCard, announcement.priority === "important" && styles.importantCard]}>
      <View style={styles.heading}>
        <View style={styles.headingTitle}>
          {isBirthday ? <Text style={styles.birthdayIcon}>🎂</Text> : null}
          <Text style={styles.title}>{announcement.title}</Text>
        </View>
        {!isBirthday && ["important", "urgent"].includes(announcement.priority) ? (
          <Text style={[styles.priority, announcement.priority === "urgent" ? styles.urgentPriority : styles.importantPriority]}>
            {announcement.priority}
          </Text>
        ) : null}
      </View>

      {!isBirthday && publicationDate ? (
        <Text style={styles.published}>Published: {publicationDate}</Text>
      ) : null}

      {isBirthday && Array.isArray(announcement.employees) && announcement.employees.length > 0 ? (
        <View style={styles.employeeList}>
          {announcement.employees.map((employee) => {
            const avatar = imageUri(employee.avatar_url);
            return (
              <View key={employee.id} style={styles.employeeChip}>
                <View style={styles.avatar}>
                  {avatar ? (
                    <AuthenticatedImage
                      uri={avatar}
                      style={styles.avatarImage}
                      fallbackText={initials(employee.name)}
                    />
                  ) : (
                    <Text style={styles.avatarInitials}>{initials(employee.name)}</Text>
                  )}
                </View>
                <View style={styles.employeeText}>
                  <Text style={styles.employeeName}>{employee.name}</Text>
                  {employee.designation ? <Text style={styles.employeeDesignation}>{employee.designation}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {description ? <Text style={styles.description}>{description}</Text> : null}

      {images.length > 0 ? (
        <View style={styles.attachments}>
          <Text style={styles.sectionLabel}>Attachments · {images.length} {images.length === 1 ? "image" : "images"}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageList}>
            {images.map((image, index) => (
              <TouchableOpacity
                key={image.id || image.image_url}
                accessibilityRole="button"
                accessibilityLabel={`View ${image.filename || `announcement image ${index + 1}`}`}
                onPress={() => setSelectedImageIndex(index)}
              >
                <AuthenticatedImage
                  uri={imageUri(image.image_url, true)}
                  style={styles.thumbnail}
                  fallbackText="Image unavailable"
                />
                <Text numberOfLines={1} style={styles.imageFilename}>{image.filename || `Image ${index + 1}`}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {links.length > 0 ? (
        <View style={styles.linkList}>
          <Text style={styles.sectionLabel}>Links</Text>
          {links.map((link, index) => (
            <TouchableOpacity
              key={`${index}-${link.text}`}
              accessibilityRole="link"
              onPress={() => openLink(link.href)}
              style={styles.link}
            >
              <Text style={styles.linkText}>{link.text}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <Text style={styles.meta}>
        {isBirthday ? "Automatic birthday announcement" : `From: ${author || "Unknown"}`}
        {isBirthday && publicationDate ? ` · ${publicationDate}` : ""}
      </Text>
      {!isBirthday ? <Text style={styles.category}>{category}</Text> : null}

      <Modal
        visible={selectedImage != null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedImageIndex(null)}
      >
        <View style={styles.viewerOverlay}>
          <View style={styles.viewerHeader}>
            <Text numberOfLines={1} style={styles.viewerTitle}>
              {selectedImage?.filename || "Announcement image"}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close image"
              onPress={() => setSelectedImageIndex(null)}
              style={styles.closeButton}
            >
              <Text style={styles.closeButtonText}>×</Text>
            </TouchableOpacity>
          </View>
          {selectedImage ? (
            <AuthenticatedImage
              uri={imageUri(selectedImage.image_url, true)}
              style={styles.fullImage}
              resizeMode="contain"
              fallbackText="Could not load this announcement image."
            />
          ) : null}
          {images.length > 1 ? (
            <View style={styles.viewerNavigation}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Previous image"
                disabled={selectedImageIndex === 0}
                onPress={() => setSelectedImageIndex((index) => Math.max(0, index - 1))}
                style={styles.viewerButton}
              >
                <Text style={styles.viewerButtonText}>Previous</Text>
              </TouchableOpacity>
              <Text style={styles.viewerPosition}>{selectedImageIndex + 1} / {images.length}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Next image"
                disabled={selectedImageIndex === images.length - 1}
                onPress={() => setSelectedImageIndex((index) => Math.min(images.length - 1, index + 1))}
                style={styles.viewerButton}
              >
                <Text style={styles.viewerButtonText}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.border, borderLeftWidth: 3, borderLeftColor: colors.orange, borderRadius: 8, padding: 12, marginTop: 10, backgroundColor: colors.white },
  urgentCard: { borderLeftColor: colors.danger, backgroundColor: "#fffafa" },
  importantCard: { borderLeftColor: colors.warning, backgroundColor: "#fffdf8" },
  heading: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  headingTitle: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  birthdayIcon: { fontSize: 16 },
  title: { flex: 1, color: colors.text, fontSize: 14, fontWeight: "700" },
  priority: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, fontSize: 10, fontWeight: "700", textTransform: "capitalize", overflow: "hidden" },
  urgentPriority: { backgroundColor: colors.dangerBg, color: colors.danger },
  importantPriority: { backgroundColor: colors.warningBg, color: "#8a5a00" },
  published: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  employeeList: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10, marginBottom: 4 },
  employeeChip: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%", padding: 7, borderRadius: 24, backgroundColor: colors.blueBg },
  avatar: { width: 34, height: 34, borderRadius: 17, overflow: "hidden", backgroundColor: "#dce9ff", alignItems: "center", justifyContent: "center" },
  avatarImage: { width: 34, height: 34 },
  avatarInitials: { color: colors.blue, fontSize: 11, fontWeight: "700" },
  employeeText: { flexShrink: 1, minWidth: 0 },
  employeeName: { color: colors.text, fontSize: 11.5, fontWeight: "700" },
  employeeDesignation: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  description: { color: colors.text, fontSize: 12.5, lineHeight: 18, marginTop: 7 },
  attachments: { marginTop: 10 },
  sectionLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "700", marginBottom: 6 },
  imageList: { gap: 8 },
  thumbnail: { width: 116, height: 84, borderRadius: 6, backgroundColor: colors.bg },
  imagePlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  imagePlaceholderText: { color: colors.textMuted, fontSize: 10, textAlign: "center", padding: 5 },
  imageFilename: { width: 116, color: colors.textMuted, fontSize: 10, marginTop: 3 },
  linkList: { marginTop: 10 },
  link: { paddingVertical: 5 },
  linkText: { color: colors.blue, fontSize: 12.5, textDecorationLine: "underline" },
  meta: { color: colors.textMuted, fontSize: 10.5, marginTop: 9 },
  category: { alignSelf: "flex-start", color: colors.blue, backgroundColor: colors.blueBg, borderRadius: 10, fontSize: 10, marginTop: 7, paddingHorizontal: 8, paddingVertical: 4 },
  viewerOverlay: { flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.92)", padding: 16 },
  viewerHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  viewerTitle: { flex: 1, color: colors.white, fontSize: 14, fontWeight: "600" },
  closeButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)" },
  closeButtonText: { color: colors.white, fontSize: 25, lineHeight: 28 },
  fullImage: { width: "100%", height: "70%" },
  viewerNavigation: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  viewerButton: { borderRadius: 8, backgroundColor: "rgba(255,255,255,0.15)", paddingHorizontal: 12, paddingVertical: 9 },
  viewerButtonText: { color: colors.white, fontSize: 12, fontWeight: "600" },
  viewerPosition: { color: colors.white, fontSize: 12 },
});
