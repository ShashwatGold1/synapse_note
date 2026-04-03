export function cleanSnapshot(snapshot: any) {
    if (!snapshot || typeof snapshot !== 'object') return snapshot;
    try {
        const copy = JSON.parse(JSON.stringify(snapshot));

        // 1. Remove unexpected properties like isDarkMode
        const removeUnexpected = (obj: any) => {
            if (!obj || typeof obj !== 'object') return;
            delete obj.isDarkMode;
            for (const key in obj) {
                removeUnexpected(obj[key]);
            }
        };
        removeUnexpected(copy);

        // 2. Fix missing currentPageId and instance_page_state pointers
        const pageIds = new Set<string>();
        const findPages = (obj: any) => {
            if (!obj || typeof obj !== 'object') return;
            if (obj.typeName === 'page' && obj.id) pageIds.add(obj.id);
            for (const key in obj) {
                findPages(obj[key]);
            }
        };
        findPages(copy);

        let defaultPageId = Array.from(pageIds)[0];

        // If there are absolutely no pages, we can't fix much, return as is.
        if (!defaultPageId) return copy;

        const fixInstancePointers = (obj: any) => {
            if (!obj || typeof obj !== 'object') return;
            if (obj.typeName === 'instance' && obj.currentPageId) {
                if (!pageIds.has(obj.currentPageId)) {
                    obj.currentPageId = defaultPageId;
                }
            }
            if (obj.typeName === 'instance_page_state' && obj.pageId) {
                if (!pageIds.has(obj.pageId)) {
                    obj.pageId = defaultPageId;
                }
            }
            for (const key in obj) {
                fixInstancePointers(obj[key]);
            }
        };

        fixInstancePointers(copy);

        return copy;
    } catch (e) {
        console.error("Failed to clean snapshot:", e);
        return snapshot;
    }
}

