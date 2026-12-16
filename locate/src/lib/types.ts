export type Coords = {
  lat: number;
  lng: number;
  accuracy?: number;
};

export type NearbyHint = {
  name: string;
  nameEn?: string;
  kind: "place" | "road";
  distanceM: number;
};

export type AddressParts = {
  formatted: string;
  formattedBn: string;
  houseNumber: string;
  road: string;
  /** Local area / mohalla / mouza (best guess) */
  area: string;
  areaBn: string;
  neighbourhood: string;
  suburb: string;
  /** City or pourashava when available */
  city: string;
  /** Bangladesh: upazila */
  upazila: string;
  district: string;
  state: string;
  postcode: string;
  country: string;
  countryCode: string;
  plusCode: string;
  nearby: NearbyHint[];
  note: string;
};

export type LocateState = {
  status: "idle" | "locating" | "ready" | "error";
  coords: Coords | null;
  address: AddressParts | null;
  error: string | null;
};
