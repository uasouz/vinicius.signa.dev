
export interface Me {
  name: string;
  nationality: string;
  about: About;
  photo: string;
  contact: Contact;
  experience: Experience[];
}

export type CompanyId =
  | 'caronsale'
  | 'matrices'
  | 'iarojus'
  | 'idwall'
  | 'sasi'
  | 'objeto'
  | 'nucash'
  | 'zenosoft'
  | 'rnp'
  | 'freelance';

export interface Experience {
  id: CompanyId;
  endDate: string;
  startDate: string;
  title: string;
  company: string;
  location: string;
  achievements: string[];
  technologies: string[];
}

export interface About {
  description: string;
  skills: string[];
}

export interface Contact {
  email: string;
  phone: string;
  github: string;
}

export default Me;


