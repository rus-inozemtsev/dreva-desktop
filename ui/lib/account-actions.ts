/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { titleOf } from "@/lib/paths";
import { notice, openFile } from "@/lib/state";
import { texts } from "~/lib/messages";
import { showError } from "~/lib/open-folder";
import { refreshStatus, status } from "~/lib/status";

/** Signs the user in through the browser. */
export async function signIn(): Promise<void> {
  await invoke("sign_in");
  await refreshStatus();
}

/** Signs the user out, or in if the user is signed out. */
export async function toggleAccount(): Promise<void> {
  if (!status.get()?.isSignedIn) {
    await signIn();
    return;
  }
  try {
    await invoke("sign_out");
  } finally {
    await refreshStatus();
  }
}

/** Changes the account and shows the result over the notes. */
export async function toggleAccountWithNotice(): Promise<void> {
  const isSignedIn = status.get()?.isSignedIn;
  notice.set(isSignedIn ? null : { text: texts.signingIn });
  try {
    await toggleAccount();
    notice.set({ text: isSignedIn ? texts.signedOut : texts.signedIn });
  } catch (cause) {
    showError(cause);
  }
}

/** Sends a copy of the open note to the account. Signs the user in if it is needed. */
export async function uploadNote(): Promise<void> {
  const session = openFile.get()?.session;
  if (!session) {
    return;
  }
  const { path, draft } = session.getSnapshot();
  const note = { title: titleOf(path), content: draft };
  notice.set({ text: texts.uploading });
  try {
    await invoke("upload_note", note).catch(async (cause) => {
      if (cause !== "signedOut") {
        throw cause;
      }
      notice.set({ text: texts.signingIn });
      await signIn();
      await invoke("upload_note", note);
    });
    notice.set({ text: texts.uploaded });
  } catch (cause) {
    showError(cause);
  }
}
