import type { Locale } from "./config";

// Text for the error / not-found screens. Kept apart from dictionaries.ts on
// purpose: these screens get no props (so the text can't be passed down like
// elsewhere), and Next ships error boundaries with every page, so importing
// the whole dictionary here would add both languages to every page's JS.

type ErrorText = {
  errorTitle: string;
  errorBody: string;
  retry: string;
  notFoundTitle: string;
  notFoundBody: string;
  home: string;
  code: string;
};

export const errorText: Record<Locale, ErrorText> = {
  el: {
    errorTitle: "Κάτι πήγε στραβά",
    errorBody: "Η σελίδα δεν φόρτωσε. Συνήθως είναι προσωρινό: δοκιμάστε ξανά σε λίγο.",
    retry: "Δοκιμάστε ξανά",
    notFoundTitle: "Δεν βρέθηκε",
    notFoundBody: "Η σελίδα ή η εγγραφή δεν υπάρχει. Ίσως διαγράφηκε ή ο σύνδεσμος είναι λάθος.",
    home: "Αρχική",
    code: "Κωδικός σφάλματος",
  },
  en: {
    errorTitle: "Something went wrong",
    errorBody: "This page didn't load. It's usually temporary: please try again in a moment.",
    retry: "Try again",
    notFoundTitle: "Not found",
    notFoundBody: "This page or record doesn't exist. It may have been deleted, or the link is wrong.",
    home: "Home",
    code: "Error code",
  },
};
