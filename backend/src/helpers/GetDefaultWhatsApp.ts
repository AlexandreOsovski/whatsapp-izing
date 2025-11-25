import AppError from "../errors/AppError";
import Whatsapp from "../models/Whatsapp";

const GetDefaultWhatsApp = async (
  tenantId: string | number,
  channelId?: number
): Promise<Whatsapp> => {
  console.log(tenantId, channelId);
  const where: any = { tenantId, status: "CONNECTED" };

  if (channelId) {
    where.id = channelId;
  } else {
    where.type = "whatsapp";
  }
  console.log('AAAAAAAA', where);
  // const defaultWhatsapp = await Whatsapp.findOne({
  //   where
  // });
  const defaultWhatsapp = await Whatsapp.findOne({
    where: { id: 4 } // aqui você está forçando buscar o id 2
  });
  console.log('BBBBBBB', defaultWhatsapp);
  if (!defaultWhatsapp || !tenantId) {
    throw new AppError("ERR_NO_DEF_WAPP_FOUND");
  }

  return defaultWhatsapp;
};

export default GetDefaultWhatsApp;
