export type CustomerStatus = "AKTIF" | "NONAKTIF";

export type CustomerDTO = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  joinedAt: string;
  status: CustomerStatus;
};

export type AdminDTO = {
  id: string;
  name: string;
  email: string;
  phone: string;
};
