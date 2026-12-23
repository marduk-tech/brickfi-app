export interface Corridor {
  _id: string;
  name: string;
  deprecated?: boolean;
  aliases: string[];
  location: {
    lat: number;
    lng: number;
  };
  description: string;
  createdAt: string;
  updatedAt: string;
}
