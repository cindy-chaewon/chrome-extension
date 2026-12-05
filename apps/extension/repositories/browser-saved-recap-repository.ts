import { browser } from 'wxt/browser';
import { createSavedRecapRepository } from './saved-recap-repository';

/** Side Panel에서 쓰는 저장소 (chrome.storage.local, `storage` 권한) */
export const savedRecapRepository = createSavedRecapRepository(browser.storage.local);
