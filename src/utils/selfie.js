import * as ImagePicker from "expo-image-picker";

// Opens the front camera. Returns { file } on success, { cancelled: true } if the
// person backed out, or { error } (e.g. camera permission denied).
export async function captureSelfie() {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return { error: "Camera permission is needed to take the required selfie. Enable it in your phone's settings." };
  const res = await ImagePicker.launchCameraAsync({
    cameraType: ImagePicker.CameraType.front,
    mediaTypes: ["images"],
    quality: 0.5, // keeps the upload small (well under the 5 MB server limit)
    allowsEditing: false,
  });
  if (res.canceled || !res.assets?.length) return { cancelled: true };
  const asset = res.assets[0];
  return { file: { uri: asset.uri, name: "selfie.jpg", type: asset.mimeType || "image/jpeg" } };
}
