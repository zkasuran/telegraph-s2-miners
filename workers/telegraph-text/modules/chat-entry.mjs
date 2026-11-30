// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import original from './worker.mjs';
import {createChatIntegration} from './chat-router.mjs';
export default createChatIntegration(original);
