/**
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { AccountRow } from "@/components/AccountRow";
import { ActionButton } from "@/components/ActionButton";
import { MenuKeys } from "@/components/MenuKeys";
import { ACCOUNT_MENU } from "@/lib/element-ids";
import { listKeys } from "@/lib/shortcuts";
import { useStore } from "@/lib/store";
import { toggleAccountWithNotice } from "~/lib/account-actions";
import { texts } from "~/lib/messages";
import { showError } from "~/lib/open-folder";
import { status as appStatus } from "~/lib/status";

/** Attributes of an item that closes the menu. */
const CLOSES_MENU = {
  type: "button",
  popoverTarget: ACCOUNT_MENU,
  popoverTargetAction: "hide",
  className: "ui-menu-item",
} as const;

/** Row with the user that opens the menu with the account, the settings, the keys and the documentation. */
export function AccountMenu() {
  const status = useStore(appStatus);
  const isSignedIn = status?.isSignedIn ?? false;
  const profile = status?.profile;
  const name = profile?.name?.trim() || profile?.email || texts.account;
  return (
    <>
      <AccountRow
        name={isSignedIn ? name : null}
        guestLabel={status ? texts.notSignedIn : ""}
        label={texts.account}
      />
      <div
        id={ACCOUNT_MENU}
        popover="auto"
        aria-label={texts.account}
        className="ui-menu fixed inset-auto bottom-14 left-2 w-60"
      >
        {isSignedIn && profile && (
          <p className="truncate px-3 pt-1 pb-2 text-xs text-muted">
            {profile.email}
          </p>
        )}
        {!isSignedIn && (
          <>
            <button
              {...CLOSES_MENU}
              onClick={() => void toggleAccountWithNotice()}
            >
              {texts.signIn}
              <MenuKeys>{listKeys("account")[0]}</MenuKeys>
            </button>
            <hr className="my-1.5 border-line" />
          </>
        )}
        <ActionButton action="openSettings" className="ui-menu-item">
          {texts.settings}
          <MenuKeys>{listKeys("settings")[0]}</MenuKeys>
        </ActionButton>
        <ActionButton action="openShortcuts" className="ui-menu-item">
          {texts.keyboard}
          <MenuKeys>{listKeys("help")[0]}</MenuKeys>
        </ActionButton>
        <button
          {...CLOSES_MENU}
          onClick={() => void invoke("open_docs").catch(showError)}
        >
          {texts.docs}
        </button>
        {isSignedIn && (
          <>
            <hr className="my-1.5 border-line" />
            <button
              {...CLOSES_MENU}
              onClick={() => void toggleAccountWithNotice()}
            >
              {texts.signOut}
              <MenuKeys>{listKeys("account")[0]}</MenuKeys>
            </button>
          </>
        )}
      </div>
    </>
  );
}
