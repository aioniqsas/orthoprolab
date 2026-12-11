import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateClinicaDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  direccion?: string;

  @Transform(({ value }: { value: unknown }) =>
    String(value as string)
      .toLowerCase()
      .trim(),
  )
  @IsEmail({}, { message: 'El correo no es válido.' })
  correo!: string;

  @IsString({ message: 'Los nombres deben ser texto.' })
  @Matches(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü' -]{1,100}$/, {
    message: 'Los nombres solo pueden contener letras, espacios, guiones y apóstrofes.',
  })
  adminNombres!: string;

  @IsString({ message: 'Los apellidos deben ser texto.' })
  @Matches(/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü' -]{1,100}$/, {
    message: 'Los apellidos solo pueden contener letras, espacios, guiones y apóstrofes.',
  })
  adminApellidos!: string;

  @Matches(/^\d{5,12}$/, {
    message: 'La cédula debe tener entre 5 y 12 dígitos.',
  })
  adminCedula!: string;
}
