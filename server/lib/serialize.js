const latLng = ({ coordinates: [lng, lat] }) => ({ lat, lng });

// An allow-list: a new database field stays private until it is added here.
export function publicListing(l) {
  return {
    id: String(l._id),
    title: l.title,
    description: l.description,
    type: l.type,
    price: l.price,
    rooms: l.rooms,
    sizeSqft: l.sizeSqft ?? null,
    area: l.area,
    location: latLng(l.publicLocation),
    photos: (l.photos || []).map((p) => `/api/photos/${p}`),
    isDemo: l.isDemo,
    createdAt: l.createdAt,
    ...(l.distance !== undefined && { distanceM: Math.round(l.distance) }),
  };
}

// Only for the owner or an admin.
export function privateListing(l) {
  return {
    ...publicListing(l),
    status: l.status,
    address: l.address,
    phone: l.phone,
    exactLocation: latLng(l.exactLocation),
  };
}
